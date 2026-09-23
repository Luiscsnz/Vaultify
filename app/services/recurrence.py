import calendar
from datetime import datetime, timedelta

from app.core.enums import Frequency


def _add_months(reference: datetime, months: int) -> datetime:
    """Suma meses conservando el día; recorta al último día si no existe.

    El 31 de enero + 1 mes cae en el 28/29 de febrero.
    """
    total = reference.month - 1 + months
    year = reference.year + total // 12
    month = total % 12 + 1
    day = min(reference.day, calendar.monthrange(year, month)[1])
    return reference.replace(year=year, month=month, day=day)


def next_occurrence(current: datetime, frequency: str, interval: int = 1) -> datetime:
    interval = max(1, interval)

    if frequency == Frequency.daily.value:
        return current + timedelta(days=interval)
    if frequency == Frequency.weekly.value:
        return current + timedelta(weeks=interval)
    if frequency == Frequency.monthly.value:
        return _add_months(current, interval)
    if frequency == Frequency.yearly.value:
        return _add_months(current, 12 * interval)

    raise ValueError(f"Frecuencia no soportada: {frequency}")


def occurrences_until(
    start: datetime,
    until: datetime,
    frequency: str,
    interval: int = 1,
    end_date: datetime | None = None,
    limit: int = 500,
) -> list[datetime]:
    """Fechas pendientes desde `start` (inclusive) hasta `until` (inclusive)."""
    dates: list[datetime] = []
    cursor = start

    while cursor <= until and len(dates) < limit:
        if end_date is not None and cursor > end_date:
            break
        dates.append(cursor)
        cursor = next_occurrence(cursor, frequency, interval)

    return dates
