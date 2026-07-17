from typing import Any, Generic, TypeVar
from pydantic import BaseModel, Field
from pydantic.generics import GenericModel

T = TypeVar("T")


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: dict[str, Any] | None = None


class Meta(BaseModel):
    request_id: str | None = None
    page: int | None = None
    page_size: int | None = None
    total: int | None = None
    extra: dict[str, Any] = Field(default_factory=dict)


class Envelope(BaseModel, Generic[T]):
    data: T | None = None
    meta: Meta = Field(default_factory=Meta)
    error: ErrorDetail | None = None

    @classmethod
    def success(cls, data: T, meta: Meta | None = None) -> "Envelope[T]":
        return cls(data=data, meta=meta or Meta())

    @classmethod
    def error(cls, code: str, message: str, details: dict[str, Any] | None = None, meta: Meta | None = None) -> "Envelope[None]":
        return cls(
            data=None,
            meta=meta or Meta(),
            error=ErrorDetail(code=code, message=message, details=details),
        )


class PaginatedMeta(Meta):
    page: int
    page_size: int
    total: int
    total_pages: int


def create_paginated_meta(page: int, page_size: int, total: int) -> PaginatedMeta:
    total_pages = (total + page_size - 1) // page_size
    return PaginatedMeta(page=page, page_size=page_size, total=total, total_pages=total_pages)