from app.schemas.common import APIModel


class PublicStatsOut(APIModel):
    members: int
    cities: int
    fields: int
