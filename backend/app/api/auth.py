from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.core.security import create_access_token, get_current_admin, verify_admin_password
from backend.app.schemas.auth import AdminMe, LoginRequest, TokenResponse


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest) -> TokenResponse:
    if not verify_admin_password(payload.username, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    token = create_access_token(payload.username)
    return TokenResponse(access_token=token, username=payload.username)


@router.get("/me", response_model=AdminMe)
def me(username: str = Depends(get_current_admin)) -> AdminMe:
    return AdminMe(username=username)
