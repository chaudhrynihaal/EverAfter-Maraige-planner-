import { useAppData } from '../AppDataContext';
import { ChatMessage } from '../types';
import { generateId } from '../../utils/id';

export function useChat() {
  const { data, update } = useAppData();
  const messages = data.chatMessages;

  const addMessage = (role: ChatMessage['role'], text: string) => {
    const message: ChatMessage = { id: generateId(), role, text, createdAt: new Date().toISOString() };
    update((prev) => ({ ...prev, chatMessages: [...prev.chatMessages, message] }));
    return message;
  };

  const clear = () => update((prev) => ({ ...prev, chatMessages: [] }));

  return { messages, addMessage, clear };
}
