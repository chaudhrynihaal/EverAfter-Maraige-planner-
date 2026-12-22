import { useAppData } from '../AppDataContext';
import { LookbookBoard, LookbookItem } from '../types';
import { generateId } from '../../utils/id';

export function useLookbook() {
  const { data, update } = useAppData();
  const boards = data.lookbookBoards;

  const addBoard = (name: string) => {
    const board: LookbookBoard = { id: generateId(), name, items: [], createdAt: new Date().toISOString() };
    update((prev) => ({ ...prev, lookbookBoards: [...prev.lookbookBoards, board] }));
    return board;
  };

  const deleteBoard = (id: string) => {
    update((prev) => ({ ...prev, lookbookBoards: prev.lookbookBoards.filter((b) => b.id !== id) }));
  };

  const addItem = (boardId: string, imageUri: string, caption: string) => {
    const item: LookbookItem = { id: generateId(), imageUri, caption, votesPartner1: null, votesPartner2: null };
    update((prev) => ({
      ...prev,
      lookbookBoards: prev.lookbookBoards.map((b) => (b.id === boardId ? { ...b, items: [...b.items, item] } : b)),
    }));
  };

  const vote = (boardId: string, itemId: string, voter: 'partner1' | 'partner2', value: 'like' | 'dislike') => {
    update((prev) => ({
      ...prev,
      lookbookBoards: prev.lookbookBoards.map((b) =>
        b.id === boardId
          ? {
              ...b,
              items: b.items.map((it) =>
                it.id === itemId
                  ? voter === 'partner1'
                    ? { ...it, votesPartner1: value }
                    : { ...it, votesPartner2: value }
                  : it
              ),
            }
          : b
      ),
    }));
  };

  const topChoice = (board: LookbookBoard): LookbookItem | null => {
    if (board.items.length === 0) return null;
    const score = (it: LookbookItem) =>
      (it.votesPartner1 === 'like' ? 1 : it.votesPartner1 === 'dislike' ? -1 : 0) +
      (it.votesPartner2 === 'like' ? 1 : it.votesPartner2 === 'dislike' ? -1 : 0);
    return [...board.items].sort((a, b) => score(b) - score(a))[0];
  };

  return { boards, addBoard, deleteBoard, addItem, vote, topChoice };
}
