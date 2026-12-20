"""Registry of source adapters. Add a source = add one import + entry here."""

from ingestion.a16z import A16zAdapter
from ingestion.antler import AntlerAdapter
from ingestion.hackernews import HackerNewsAdapter
from ingestion.producthunt import ProductHuntAdapter
from ingestion.speedrun import SpeedrunAdapter
from ingestion.techstars import TechstarsAdapter

ADAPTERS = {
    a.key: a for a in (
        A16zAdapter(),
        HackerNewsAdapter(),
        ProductHuntAdapter(),
        TechstarsAdapter(),
        SpeedrunAdapter(),
        AntlerAdapter(),
    )
}


def get_adapter(key):
    return ADAPTERS.get(key)
