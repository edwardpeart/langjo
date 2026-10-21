import hashlib
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from backend.app.config import config
from backend.app.db.database import SessionLocal, get_db
from backend.app.db.repositories.user_repo import UserRepository
from backend.app.db.schemas import TokenData

security = HTTPBearer()


def create_access_token(subject: str, email: str) -> str:
    expires_delta = timedelta(minutes=config.ACCESS_TOKEN_EXPIRE_MINUTES)
    exp = datetime.now(timezone.utc) + expires_delta
    payload = {"sub": subject, "email": email, "exp": exp}
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.ALGORITHM)


def create_refresh_token(subject: str) -> str:
    # simple refresh token implementation: longer expiry and signed token
    expires_delta = timedelta(days=30)
    exp = datetime.now(timezone.utc) + expires_delta
    payload = {"sub": subject, "exp": exp}
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.ALGORITHM)


def decode_access_token(token: str):
    try:
        return jwt.decode(token, config.SECRET_KEY, algorithms=[config.ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    token = credentials.credentials
    payload = decode_access_token(token)
    user_id = payload.get("sub")
    email = payload.get("email")
    if user_id is None or email is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = UserRepository().get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def login_user(email_or_username: str, password: str):
    db = SessionLocal()
    try:
        repo = UserRepository()
        user = None

        if "@" in email_or_username:
            user = repo.authenticate(db, email_or_username, password)
        else:
            user = repo.get_user_by_username(db, email_or_username)
            if user and user.password_hash != hashlib.sha256(password.encode()).hexdigest():
                user = None

        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
            )
        token = create_access_token(str(user.id), user.email)
        refresh = create_refresh_token(str(user.id))
        return {"access_token": token, "token_type": "bearer", "refresh_token": refresh}
    finally:
        db.close()


def refresh_access_token(refresh_token: str):
    try:
        payload = jwt.decode(refresh_token, config.SECRET_KEY, algorithms=[config.ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    db = SessionLocal()
    try:
        user = UserRepository().get_user_by_id(db, user_id)
        if user is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        access = create_access_token(str(user.id), user.email)
        return {"access_token": access, "token_type": "bearer"}
    finally:
        db.close()
