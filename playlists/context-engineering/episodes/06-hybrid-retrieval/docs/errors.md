# Error reference

## E_LOCK_409
E_LOCK_409 means another deployment holds the environment lock. Wait for that deployment to finish before retrying. Do not clear an active lock manually.

## E_AUTH_401
E_AUTH_401 means the request lacks valid credentials. Check that the configured token belongs to the intended environment. Repeating the same unauthenticated request will not fix it.
