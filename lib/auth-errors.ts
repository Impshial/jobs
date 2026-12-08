type AuthAction='sign-in'|'reset'|'update-password';

/** Map documented auth codes to actionable text without exposing upstream details. */
export function authErrorMessage(error:unknown,action:AuthAction):string {
  const detail=error&&typeof error==='object'?error as {name?:unknown;code?:unknown;status?:unknown}:{};
  const status=typeof detail.status==='number'?detail.status:undefined;
  const code=typeof detail.code==='string'?detail.code:'';
  if(status===429||code==='over_request_rate_limit'||code==='over_email_send_rate_limit')return 'Too many requests. Wait a few minutes and try again.';
  if(detail.name==='AuthRetryableFetchError'||detail.name==='TypeError'||status===0||status===408||(status!==undefined&&status>=500)||code==='request_timeout'||code==='unexpected_failure')return 'The sign-in service is unavailable. Check your connection and try again. If this continues, contact the site owner.';
  if(action==='sign-in'&&code==='invalid_credentials')return 'Email or password is incorrect.';
  if(code==='email_not_confirmed')return 'Confirm your email address before signing in.';
  if(action==='reset'&&code==='email_address_not_authorized')return 'Password reset email could not be sent. Contact the site owner to check email delivery.';
  if(action==='update-password'){
    if(code==='weak_password')return 'Choose a stronger password with at least 12 characters.';
    if(code==='same_password')return 'Choose a password different from your current password.';
    if(['session_expired','session_not_found','refresh_token_not_found','otp_expired'].includes(code))return 'This reset session has expired. Request a new password reset link.';
    return 'Could not change the password. Try again or request a new reset link.';
  }
  return action==='reset'?'Could not request a password reset. Try again. If this continues, contact the site owner.':'Could not sign in. Try again. If this continues, contact the site owner.';
}
