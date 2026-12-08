import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {AuthApiError,AuthRetryableFetchError} from '@supabase/supabase-js';

await mkdir('.local-runtime/checks',{recursive:true});
await build({entryPoints:['lib/auth-errors.ts'],outfile:'.local-runtime/checks/auth-errors.mjs',bundle:true,platform:'node',format:'esm',logLevel:'silent'});
const {authErrorMessage}=await import('../.local-runtime/checks/auth-errors.mjs');
let passed=0;
function check(name,fn){fn();passed++;console.log('PASS '+name);}
check('Network and service outages never blame the password',()=>{
  for(const error of [new TypeError('Failed to fetch'),new AuthRetryableFetchError('Failed to fetch',0),new AuthApiError('Service unavailable',503)]){
    for(const action of ['sign-in','reset','update-password']){
      assert.match(authErrorMessage(error,action),/service is unavailable/);
      assert.doesNotMatch(authErrorMessage(error,action),/incorrect|stronger/);
    }
  }
});
check('Only an explicit invalid-credentials response reports an incorrect password',()=>{
  assert.match(authErrorMessage(new AuthApiError('Invalid login credentials',400,'invalid_credentials'),'sign-in'),/Email or password is incorrect/);
  assert.doesNotMatch(authErrorMessage(new AuthApiError('Invalid API key',401),'sign-in'),/incorrect/);
});
check('Rate limits and email delivery failures give the corresponding next step',()=>{
  assert.match(authErrorMessage(new AuthApiError('Rate limited',429),'reset'),/Wait a few minutes/);
  assert.match(authErrorMessage(new AuthApiError('Unavailable recipient',400,'email_address_not_authorized'),'reset'),/check email delivery/);
});
check('Password updates distinguish weak passwords, expired sessions, and outages',()=>{
  assert.match(authErrorMessage(new AuthApiError('Weak',422,'weak_password'),'update-password'),/stronger password/);
  assert.match(authErrorMessage(new AuthApiError('Expired',401,'session_expired'),'update-password'),/new password reset link/);
  assert.match(authErrorMessage(new AuthApiError('Same',422,'same_password'),'update-password'),/different from your current/);
});
check('Unknown errors do not reveal upstream response details',()=>{
  for(const action of ['sign-in','reset','update-password'])for(const error of [null,'private error',new Error('private upstream token'),{status:400,message:'private account data'}]){
    assert.doesNotMatch(authErrorMessage(error,action),/private|token|account data/);
  }
});
console.log(`\n${passed} auth checks passed. No live credentials or emails used.`);
