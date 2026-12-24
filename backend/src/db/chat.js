import { query } from '../config/database.js';
import { isUuid, iso } from './util.js';

const HISTORY_SIZE = 50;
const RETENTION_DAYS = 30;

const toChatJSON = (row) => row && ({
    id: row.id,
    text: row.content,
    sender: { _id: row.user_id || undefined, name: row.user_name, role: row.user_role },
    timestamp: iso(row.created_at)
});

// Latest messages, oldest first
export const listChat = async () => {
    const { rows } = await query(
        `select * from chat_messages
         where created_at > now() - make_interval(days => $2)
         order by created_at desc limit $1`,
        [HISTORY_SIZE, RETENTION_DAYS]
    );
    return rows.reverse().map(toChatJSON);
};

export const addChatMessage = async ({ user, text }) => {
    const { rows } = await query(
        `insert into chat_messages (user_id, user_name, user_role, content)
         values ($1, $2, $3, $4) returning *`,
        [user._id || null, user.name, user.role, text]
    );
    // Old messages are hidden after the retention period; remove them for good here
    await query('delete from chat_messages where created_at < now() - make_interval(days => $1)', [RETENTION_DAYS]);
    return toChatJSON(rows[0]);
};

export const findChatMessage = async (id) => {
    if (!isUuid(id)) return null;
    const { rows } = await query('select * from chat_messages where id = $1', [id]);
    return toChatJSON(rows[0]);
};

export const deleteChatMessage = (id) => query('delete from chat_messages where id = $1', [id]);
