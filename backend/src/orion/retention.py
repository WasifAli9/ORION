"""Housekeeping for finished chats: queue them for grading, and anonymise them when they expire."""

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from orion.config import Settings
from orion.db import Conversation, EscalationCase, GradingJob, Message

logger = logging.getLogger(__name__)

REMOVED = "[removed]"


def queue_grading(db_factory, settings: Settings) -> int:
    """Add a pending grading job for every closed chat that has none. Returns how many."""
    try:
        with db_factory() as db:
            ids = db.scalars(
                select(Conversation.id).where(
                    Conversation.business_id == settings.BUSINESS_ID,
                    Conversation.status == "closed",
                    Conversation.id.not_in(select(GradingJob.conversation_id)),
                )
            ).all()
            db.add_all(GradingJob(conversation_id=chat_id) for chat_id in ids)
            db.commit()
            return len(ids)
    except SQLAlchemyError as e:
        logger.error("Could not queue grading jobs: %s", type(e).__name__)
        return 0


def anonymize_expired(db_factory, settings: Settings) -> int:
    """Remove the words of chats that ended before the retention period. Counts, outcomes and timings stay."""
    now = datetime.now(UTC)
    try:
        with db_factory() as db:
            chats = db.scalars(
                select(Conversation).where(
                    Conversation.business_id == settings.BUSINESS_ID,
                    Conversation.anonymized_at.is_(None),
                    Conversation.ended_at < now - timedelta(days=settings.RETENTION_DAYS),
                )
            ).all()
            for chat in chats:
                for message in db.scalars(select(Message).where(Message.conversation_id == chat.id)):
                    message.text = REMOVED
                    # The keys are the topic names the dashboard counts. The values repeat the customer's question.
                    message.topics = dict.fromkeys(message.topics, "") if message.topics else None
                    message.verification = None
                for case in db.scalars(select(EscalationCase).where(EscalationCase.conversation_id == chat.id)):
                    case.summary = case.resolution_note = None
                    for callback in case.callbacks:
                        callback.phone, callback.preferred_time = REMOVED, None
                # summarized_at stops the summary job writing a new summary of the removed text.
                chat.summary, chat.summarized_at, chat.anonymized_at = None, now, now
            db.commit()
            return len(chats)
    except SQLAlchemyError as e:
        logger.error("Could not anonymise old chats: %s", type(e).__name__)
        return 0
