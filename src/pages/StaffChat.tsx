import { useState, useMemo, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useStaffList, useStaffConversations, useStaffThread } from '@/hooks/useStaffChat';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageCircle, Search, Pin, PinOff, Paperclip, X } from 'lucide-react';

export default function StaffChat() {
  const { user } = useAuth();
  const userId = user?.id || null;

  const { staff } = useStaffList(userId);
  const { conversations } = useStaffConversations(userId);

  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
  const { messages, sendMessage, togglePin, uploadingAttachment } = useStaffThread(userId, selectedStaff);
  const [query, setQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [messageSearch, setMessageSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(s => s.full_name.toLowerCase().includes(q));
  }, [staff, query]);

  const convMap = useMemo(() => {
    const m = new Map<string, any>();
    (conversations || []).forEach(c => {
      if (c && c.contactId) m.set(c.contactId, c);
      else if (c && c.contact_id) m.set(c.contact_id, c);
    });
    return m;
  }, [conversations]);

  const formatTimestamp = (iso?: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString();
  };

  const handleSelect = (id: string) => {
    setSelectedStaff(id);
    setMessageSearch('');
    setSelectedFile(null);
  };

  const filteredMessages = useMemo(() => {
    const q = messageSearch.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(msg => msg.content.toLowerCase().includes(q));
  }, [messages, messageSearch]);

  const pinnedMessages = useMemo(() => {
    return messages.filter(msg => msg.is_pinned);
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff || (!messageInput.trim() && !selectedFile)) return;
    const input = messageInput.trim();
    setMessageInput('');
    const sent = await sendMessage(input, selectedFile);
    if (sent) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } else {
      setMessageInput(input);
    }
  };

  return (
    <div className="h-screen flex bg-background">
      <div className="w-80 border-r flex flex-col">
        <div className="p-4 border-b">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            <h3 className="font-semibold">Staff Chat</h3>
          </div>
          <div className="mt-3">
            <div className="relative">
              <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search staff..." />
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
            </div>
          </div>
        </div>

        <ScrollArea className="flex-1 p-2">
          <div className="space-y-2">
            {filtered.map(s => {
              const conv = convMap.get(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => handleSelect(s.id)}
                  className={`w-full text-left p-2 rounded-lg transform transition-all duration-150 ${selectedStaff === s.id ? 'bg-accent text-accent-foreground shadow-sm' : 'hover:-translate-y-0.5 hover:shadow'} `}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground">
                      {s.full_name.slice(0,1)}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <div className="font-medium text-sm truncate">{s.full_name}</div>
                        <div className="text-xs text-muted-foreground">{formatTimestamp(conv?.lastMessageTime)}</div>
                      </div>
                      <div className="text-xs text-muted-foreground truncate">{conv?.lastMessage || 'No messages yet'}</div>
                    </div>
                    {conv?.unreadCount > 0 && (
                      <div className="ml-2 inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium rounded-full bg-destructive text-destructive-foreground">
                        {conv.unreadCount}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col">
        {selectedStaff ? (
          <>
            <div className="p-4 border-b">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground">{(staff.find(s => s.id === selectedStaff)?.full_name || 'U').slice(0,1)}</div>
                <div>
                  <div className="font-semibold">{staff.find(s => s.id === selectedStaff)?.full_name}</div>
                  <div className="text-xs text-muted-foreground">Staff</div>
                </div>
              </div>
              <div className="mt-3 relative">
                <Input
                  value={messageSearch}
                  onChange={e => setMessageSearch(e.target.value)}
                  placeholder="Search in messages..."
                  className="pr-9"
                />
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
              </div>
            </div>

            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {pinnedMessages.length > 0 && (
                  <div className="rounded-lg border p-3 bg-muted/20">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                      Pinned messages ({pinnedMessages.length})
                    </div>
                    <div className="space-y-2">
                      {pinnedMessages.map(msg => (
                        <div key={`pinned-${msg.id}`} className="text-sm bg-background rounded border p-2">
                          <div className="line-clamp-2">{msg.content}</div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {new Date(msg.created_at).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {filteredMessages.map(msg => (
                  <div key={msg.id} className={`flex ${msg.sender_user_id === userId ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[65%] px-3 py-2 rounded-lg ${msg.sender_user_id === userId ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                      <div className="text-sm">{msg.content}</div>
                      {msg.attachment_url && (
                        <a
                          href={msg.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs underline mt-2 block opacity-90 hover:opacity-100"
                        >
                          {msg.attachment_name || 'Open attachment'}
                        </a>
                      )}
                      <div className="text-xs opacity-70 mt-1 flex items-center justify-between gap-2">
                        <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                        <button
                          type="button"
                          aria-label={msg.is_pinned ? 'Unpin message' : 'Pin message'}
                          onClick={() => togglePin(msg.id, !msg.is_pinned)}
                          className="opacity-80 hover:opacity-100 transition-opacity"
                        >
                          {msg.is_pinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {filteredMessages.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No messages match your search.
                  </p>
                )}
              </div>
            </ScrollArea>

            <div className="p-4 border-t">
              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                />
                <Button type="button" variant="outline" size="icon" onClick={() => fileInputRef.current?.click()}>
                  <Paperclip className="h-4 w-4" />
                </Button>
                <div className="flex-1 space-y-2">
                  <Input value={messageInput} onChange={e => setMessageInput(e.target.value)} placeholder="Type a message..." />
                  {selectedFile && (
                    <div className="flex items-center justify-between rounded border px-2 py-1 text-xs">
                      <span className="truncate pr-2">{selectedFile.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        aria-label="Remove attachment"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <Button type="submit" disabled={uploadingAttachment}>
                  {uploadingAttachment ? 'Uploading...' : 'Send'}
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-muted-foreground">Select a staff member to start chatting</p>
          </div>
        )}
      </div>
    </div>)
}
