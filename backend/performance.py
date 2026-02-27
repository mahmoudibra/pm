"""
Performance optimizations for database queries.
Includes caching strategies and query optimization helpers.
"""

import functools
import logging
import time
from typing import Any, Callable

logger = logging.getLogger(__name__)

# Simple in-memory cache (production should use Redis)
_cache: dict[str, tuple[Any, float]] = {}
_CACHE_TTL = 60  # seconds


def cached(ttl: int = _CACHE_TTL):
    """
    Decorator to cache function results for a specified TTL.
    Use for expensive queries that don't change frequently.
    """
    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            # Create cache key from function name and args
            key = f"{func.__name__}:{str(args)}:{str(kwargs)}"

            # Check cache
            if key in _cache:
                result, timestamp = _cache[key]
                if time.time() - timestamp < ttl:
                    logger.debug(f"Cache hit: {func.__name__}")
                    return result

            # Execute function
            result = func(*args, **kwargs)

            # Store in cache
            _cache[key] = (result, time.time())
            logger.debug(f"Cache miss: {func.__name__}")

            return result

        return wrapper
    return decorator


def clear_cache():
    """Clear all cached data."""
    global _cache
    _cache = {}
    logger.info("Cache cleared")


def log_query_time(func: Callable) -> Callable:
    """
    Decorator to log query execution time.
    Useful for identifying slow queries.
    """
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        start = time.time()
        result = func(*args, **kwargs)
        elapsed = (time.time() - start) * 1000  # ms

        if elapsed > 100:  # Log slow queries (>100ms)
            logger.warning(f"Slow query: {func.__name__} took {elapsed:.2f}ms")
        else:
            logger.debug(f"Query: {func.__name__} took {elapsed:.2f}ms")

        return result

    return wrapper
