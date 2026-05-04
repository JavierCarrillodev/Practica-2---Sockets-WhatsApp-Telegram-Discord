import React, { useState, useEffect, useRef } from 'react';
import { useWebSocket } from '../hooks/useWebSocket';
import { LogOut, Send, Hash, Settings, Users, MessageSquare, Plus, User as UserIcon, Inbox, Paperclip, X, Check, CheckCheck } from 'lucide-react';
import SettingsModal from '../components/SettingsModal';
import NewChatModal from '../components/NewChatModal';
import NewGroupModal from '../components/NewGroupModal';
import GroupSettingsModal from '../components/GroupSettingsModal';
import RequestsModal from '../components/RequestsModal';
import api from '../api';

const ChatApp = ({ auth, setAuth }) => {
    const [activeChannel, setActiveChannel] = useState("general");
    const [msgInput, setMsgInput] = useState("");
    const [showSettings, setShowSettings] = useState(false);
    const [showNewChat, setShowNewChat] = useState(false);
    const [showNewGroup, setShowNewGroup] = useState(false);
    const [selectedGroupForSettings, setSelectedGroupForSettings] = useState(null);
    const [showRequestsModal, setShowRequestsModal] = useState(false);
    const [privateChats, setPrivateChats] = useState([]);
    const [groupChats, setGroupChats] = useState([]);
    const [toastMessage, setToastMessage] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [zoomedImage, setZoomedImage] = useState(null);
    const [incomingRequests, setIncomingRequests] = useState([]);
    const [acceptedRequests, setAcceptedRequests] = useState([]);
    const fileInputRef = useRef(null);
    
    const [contextMenuMsg, setContextMenuMsg] = useState(null);
    const [editingMsg, setEditingMsg] = useState(null);
    const [editContent, setEditContent] = useState("");
    
    // WebSockets Extendido
    const { 
        messages, 
        setMessages,
        typingUsers, 
        wsIncomingReqs, 
        setWsIncomingReqs, 
        wsAcceptedReqs, 
        setWsAcceptedReqs, 
        incomingGroupRequests, 
        setIncomingGroupRequests, 
        acceptedGroupRequests, 
        setAcceptedGroupRequests, 
        deletedGroups,
        setDeletedGroups,
        updatedGroups,
        setUpdatedGroups,
        kickedFromGroup,
        setKickedFromGroup,
        sendMessage, 
        sendTypingStatus,
        sendReadReceipt
    } = useWebSocket(activeChannel, auth.username, auth.userId);
    const [isTyping, setIsTyping] = useState(false);
    const sentReadReceipts = useRef(new Set());

    useEffect(() => {
        const timeout = setTimeout(() => {
            if (isTyping) {
                sendTypingStatus(false);
                setIsTyping(false);
            }
        }, 1500);
        return () => clearTimeout(timeout);
    }, [msgInput]);

    useEffect(() => {
        const handleRead = () => {
            if (document.hasFocus()) {
                messages.forEach(msg => {
                    if (msg.senderName !== auth.username && !msg.isRead && !sentReadReceipts.current.has(msg.messageId)) {
                        sendReadReceipt(msg.messageId);
                        sentReadReceipts.current.add(msg.messageId);
                    }
                });
            }
        };
        handleRead();
        window.addEventListener('focus', handleRead);
        return () => window.removeEventListener('focus', handleRead);
    }, [messages, sendReadReceipt, auth.username]);

    const initialRequestsFetched = useRef(false);
    const prevReqLen = useRef(0);

    useEffect(() => {
        api.get('/chat-requests/pending').then(({ data }) => {
            setIncomingRequests(data);
            initialRequestsFetched.current = true;
            prevReqLen.current = data.length;
        }).catch();

        api.get('/groups/my-groups').then(({ data }) => {
            setGroupChats(data);
        }).catch();

        api.get('/groups/invitations').then(({ data }) => {
            setIncomingGroupRequests(data);
        }).catch();
        
        api.get('/chat-requests/my-chats').then(({ data }) => {
            setPrivateChats(data);
        }).catch();
    }, [auth]);

    useEffect(() => {
        if (wsIncomingReqs.length > 0) {
            setIncomingRequests(prev => {
                const newReqs = [...prev];
                wsIncomingReqs.forEach(inReq => {
                    if (!newReqs.find(r => r.requestId === inReq.requestId)) {
                         newReqs.push(inReq);
                    }
                });
                return newReqs;
            });
            setWsIncomingReqs([]);
        }
    }, [wsIncomingReqs, setWsIncomingReqs]);

    useEffect(() => {
        if (wsAcceptedReqs.length > 0) {
            setAcceptedRequests(prev => [...prev, ...wsAcceptedReqs]);
            setWsAcceptedReqs([]);
        }
    }, [wsAcceptedReqs, setWsAcceptedReqs]);

    useEffect(() => {
        if (initialRequestsFetched.current && incomingRequests.length > prevReqLen.current) {
            const latest = incomingRequests[incomingRequests.length - 1];
            setToastMessage(`🌟 ¡Nueva solicitud de chat de ${latest.senderName}!`);
            setTimeout(() => setToastMessage(null), 5000);
        }
        prevReqLen.current = incomingRequests.length;
    }, [incomingRequests]);

    useEffect(() => {
        if (acceptedRequests.length > 0) {
            const accepted = acceptedRequests[acceptedRequests.length - 1];
            if (!privateChats.find(c => c.id === accepted.newChatId)) {
                setPrivateChats(prev => [...prev, { label: accepted.targetUsername, id: accepted.newChatId }]);
                setToastMessage(`✅ ¡${accepted.targetUsername} ha aceptado tu solicitud!`);
                setTimeout(() => setToastMessage(null), 5000);
            }
            setActiveChannel(accepted.newChatId);
        }
    }, [acceptedRequests]);

    const handleAcceptRequest = async (reqId, senderName, accept) => {
        try {
            const { data } = await api.post(`/chat-requests/respond/${reqId}?accept=${accept}`);
            if (accept) {
                const newChatId = data.newChatId;
                if (!privateChats.find(c => c.id === newChatId)) {
                    setPrivateChats(prev => [...prev, { label: senderName, id: newChatId }]);
                }
                setActiveChannel(newChatId);
                setShowRequestsModal(false);
            }
            setIncomingRequests(prev => prev.filter(r => r.requestId !== reqId));
        } catch(e) {
            alert("No se ha podido responder: " + (e.response?.data || e.message));
        }
    };

    const handleEditMessageSubmit = async (e) => {
        e.preventDefault();
        if (!editContent.trim()) {
            setEditingMsg(null);
            return;
        }
        try {
            await api.put(`/messages/${editingMsg.messageId}`, { content: editContent });
            setEditingMsg(null);
        } catch (err) {
            alert("Error al editar el mensaje.");
        }
    };

    const handleDeleteMessage = async (msgId) => {
        if (!window.confirm("¿Seguro que quieres eliminar este mensaje para todos?")) return;
        try {
            await api.delete(`/messages/${msgId}`);
            setContextMenuMsg(null);
        } catch (err) {
            alert("Error al eliminar.");
        }
    };

    useEffect(() => {
        if (acceptedGroupRequests.length > 0) {
            const newGroup = acceptedGroupRequests[acceptedGroupRequests.length - 1];
            // Limpiar de la lista de expulsados si fue re-invitado
            setKickedGroupIds(prev => prev.filter(id => id !== newGroup.id));
            if (!groupChats.find(g => g.id === newGroup.id)) {
                setGroupChats(prev => [...prev, newGroup]);
                setToastMessage(`✅ ¡${newGroup.name} (Grupo) se ha unido!`);
                setTimeout(() => setToastMessage(null), 5000);
            } else {
                // Ya existía (re-invitado), actualizar datos
                setGroupChats(prev => prev.map(g => g.id === newGroup.id ? newGroup : g));
            }
        }
    }, [acceptedGroupRequests]);

    // Escuchar grupos eliminados en tiempo real
    useEffect(() => {
        if (deletedGroups.length > 0) {
            const deleted = deletedGroups[deletedGroups.length - 1];
            setGroupChats(prev => prev.filter(g => g.id !== deleted.groupId));
            if (activeChannel === 'group_' + deleted.groupId) {
                setActiveChannel('general');
            }
            setToastMessage(`🗑️ El grupo "${deleted.groupName}" ha sido eliminado.`);
            setTimeout(() => setToastMessage(null), 5000);
            setDeletedGroups([]);
        }
    }, [deletedGroups]);

    // Escuchar actualizaciones de grupo (nuevo miembro se unió)
    useEffect(() => {
        if (updatedGroups.length > 0) {
            const updated = updatedGroups[updatedGroups.length - 1];
            setGroupChats(prev => prev.map(g => g.id === updated.id ? updated : g));
            // Si tenemos el modal abierto con ese grupo, actualizarlo
            if (selectedGroupForSettings && selectedGroupForSettings.id === updated.id) {
                setSelectedGroupForSettings(updated);
            }
            setUpdatedGroups([]);
        }
    }, [updatedGroups]);

    // Escuchar expulsión de grupo (estilo WhatsApp: el grupo se queda pero no puedes escribir)
    const [kickedGroupIds, setKickedGroupIds] = useState([]);
    
    useEffect(() => {
        if (kickedFromGroup) {
            setKickedGroupIds(prev => [...prev, kickedFromGroup.groupId]);
            // Cerrar el modal de settings si estaba abierto para ese grupo
            if (selectedGroupForSettings && selectedGroupForSettings.id === kickedFromGroup.groupId) {
                setSelectedGroupForSettings(null);
            }
            setToastMessage(`⛔ Has sido expulsado del grupo "${kickedFromGroup.groupName}".`);
            setTimeout(() => setToastMessage(null), 6000);
            setKickedFromGroup(null);
        }
    }, [kickedFromGroup]);
    
    // Helper: ¿estoy viendo un grupo del que me expulsaron?
    const isKickedFromActiveGroup = activeChannel.startsWith('group_') && kickedGroupIds.includes(parseInt(activeChannel.replace('group_', '')));

    const handleAcceptGroupRequest = async (invitationId, accept) => {
        try {
            await api.post(`/groups/invitations/${invitationId}/respond?accept=${accept}`);
            // Fetch groups again to ensure full data sync (since backend also returns full group if accepted)
            if (accept) {
                const { data } = await api.get('/groups/my-groups');
                setGroupChats(data);
            }
            setIncomingGroupRequests(prev => prev.filter(r => r.invitationId !== invitationId));
        } catch(e) {
            alert("Error al responder invitación: " + e.message);
        }
    };

    const handleDeletePrivateChat = async (chatId) => {
        try {
            await api.delete(`/chat-requests/delete-chat/${chatId}`);
            setPrivateChats(prev => prev.filter(c => c.id !== chatId));
            if (activeChannel === chatId) {
                setActiveChannel('general');
            }
            setToastMessage("Chat eliminado correctamente.");
            setTimeout(() => setToastMessage(null), 4000);
        } catch (err) {
            setToastMessage("Error al eliminar el chat.");
            setTimeout(() => setToastMessage(null), 4000);
        }
    };

    const handleInput = (e) => {
        setMsgInput(e.target.value);
        if (!isTyping) {
            setIsTyping(true);
            sendTypingStatus(true);
        }
    };

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleSend = async (e) => {
        e.preventDefault();
        if (!msgInput.trim() && !selectedFile) return;

        let uploadedImageUrl = null;
        if (selectedFile) {
            setIsUploading(true);
            const formData = new FormData();
            formData.append("file", selectedFile);
            try {
                const { data } = await api.post("/files/upload", formData);
                uploadedImageUrl = data.imageUrl;
            } catch (err) {
                alert("Error subiendo la imagen: " + (err.response?.data || err.message));
                setIsUploading(false);
                return;
            }
            setIsUploading(false);
        }

        sendMessage(msgInput, uploadedImageUrl);
        setMsgInput("");
        setSelectedFile(null);
        if(fileInputRef.current) fileInputRef.current.value = null;
        sendTypingStatus(false);
        setIsTyping(false);
    };

    const handleChatCreated = (response) => {
        if(response.success){
            setToastMessage(response.message);
            setTimeout(() => setToastMessage(null), 4000);
        }
    };

    const logout = () => {
        sessionStorage.clear();
        setAuth(null);
    };

    const defaultAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${auth.username}`;

    return (
        <div className="flex h-screen w-full font-sans transition-colors duration-200" style={{ backgroundColor: 'var(--color-secondary)'}}>
            <div className="w-[72px] flex flex-col items-center py-3 gap-2 border-r" style={{ backgroundColor: 'var(--color-tertiary)', borderColor: 'var(--border-color)' }}>
                <div className="w-12 h-12 bg-primary rounded-[16px] flex items-center justify-center cursor-pointer transition-all hover:rounded-[12px]">
                    <MessageSquare size={26} color="white" />
                </div>
                <div className="w-8 h-[2px] my-1 rounded" style={{ backgroundColor: 'var(--border-color)' }}></div>
                
                <div 
                    title="Añadir Usuario a DMs"
                    onClick={() => setShowNewChat(true)}
                    className="w-12 h-12 rounded-[24px] flex items-center justify-center cursor-pointer transition-all hover:bg-green-500 hover:text-white hover:rounded-[16px] text-green-500 bg-black/20"
                >
                    <Plus size={24} />
                </div>
                
                <div 
                    title="Crear Nuevo Grupo"
                    onClick={() => setShowNewGroup(true)}
                    className="w-12 h-12 mt-2 rounded-[24px] flex items-center justify-center cursor-pointer transition-all hover:bg-blue-500 hover:text-white hover:rounded-[16px] text-blue-500 bg-black/20"
                >
                    <Users size={22} />
                </div>

                <div className="w-8 h-[2px] my-1 mt-2 mb-2 rounded" style={{ backgroundColor: 'var(--border-color)' }}></div>
                
                <div 
                    title="Bandeja de Solicitudes"
                    onClick={() => setShowRequestsModal(true)}
                    className="w-12 h-12 rounded-[24px] flex items-center justify-center cursor-pointer transition-all hover:bg-indigo-500 hover:text-white hover:rounded-[16px] text-gray-300 relative bg-black/20"
                >
                    <Inbox size={22} />
                    {incomingRequests.length + incomingGroupRequests.length > 0 && (
                        <div className="absolute top-2 right-2 flex space-x-1">
                            <span className="flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 text-[8px] justify-center items-center font-bold text-white leading-none shadow-xl scale-125 transform transition-transform" style={{ paddingBottom: '1px' }}>{incomingRequests.length + incomingGroupRequests.length > 9 ? '9+' : incomingRequests.length + incomingGroupRequests.length}</span>
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <div className="w-60 flex flex-col border-r" style={{ backgroundColor: 'var(--color-secondary)', borderColor: 'var(--border-color)' }}>
                <div className="h-12 border-b flex items-center px-4 font-bold shadow-sm" style={{ borderColor: 'var(--border-color)', color: 'var(--color-text-main)' }}>
                    DAMChat Server
                </div>
                
                <div className="flex-1 p-2 overflow-y-auto">
                    <div className="text-xs font-bold mb-1 px-2 uppercase mt-2" style={{ color: 'var(--color-text-muted)' }}>Canales Públicos</div>
                    <div className={`flex items-center px-2 py-1.5 rounded cursor-pointer transition-colors ${activeChannel === 'general' ? 'bg-primary text-white' : 'hover:bg-black/10'}`} style={{ color: activeChannel === 'general' ? 'white' : 'var(--color-text-muted)' }} onClick={() => setActiveChannel('general')}>
                        <Hash size={20} className="mr-1.5 opacity-60" /> general
                    </div>
                    <div className={`flex items-center px-2 py-1.5 rounded cursor-pointer mt-1 transition-colors ${activeChannel === 'dudas' ? 'bg-primary text-white' : 'hover:bg-black/10'}`} style={{ color: activeChannel === 'dudas' ? 'white' : 'var(--color-text-muted)' }} onClick={() => setActiveChannel('dudas')}>
                        <Hash size={20} className="mr-1.5 opacity-60" /> dudas-java
                    </div>

                    {groupChats.length > 0 && (
                        <>
                            <div className="text-xs font-bold mb-1 px-2 uppercase mt-6" style={{ color: 'var(--color-text-muted)' }}>Mis Grupos</div>
                            {groupChats.map((group) => (
                                <div key={group.id} className={`flex items-center justify-between px-2 py-1.5 rounded cursor-pointer mt-1 transition-colors ${activeChannel === 'group_'+group.id ? 'bg-primary text-white' : 'hover:bg-black/10'}`} style={{ color: activeChannel === 'group_'+group.id ? 'white' : 'var(--color-text-muted)' }} onClick={() => setActiveChannel('group_'+group.id)}>
                                    <div className="flex items-center truncate">
                                        {group.avatarUrl ? (
                                            <img src={group.avatarUrl} alt="grupo" className="w-5 h-5 rounded object-cover mr-2 flex-shrink-0" />
                                        ) : (
                                            <Users size={20} className="mr-1.5 opacity-60 flex-shrink-0" />
                                        )}
                                        <span className="truncate">{group.name}</span>
                                    </div>
                                    <span className="text-[10px] opacity-70 ml-2">{group.members.length}</span>
                                </div>
                            ))}
                        </>
                    )}

                    {privateChats.length > 0 && (
                        <>
                            <div className="text-xs font-bold mb-1 px-2 uppercase mt-6" style={{ color: 'var(--color-text-muted)' }}>Mensajes Directos</div>
                            {privateChats.map((chat) => (
                                <div key={chat.id} className={`flex items-center justify-between px-2 py-1.5 rounded cursor-pointer mt-1 transition-colors group/chat ${activeChannel === chat.id ? 'bg-primary text-white' : 'hover:bg-black/10'}`} style={{ color: activeChannel === chat.id ? 'white' : 'var(--color-text-muted)' }} onClick={() => setActiveChannel(chat.id)}>
                                    <div className="flex items-center truncate">
                                        <UserIcon size={20} className="mr-1.5 opacity-60 flex-shrink-0" />
                                        <span className="truncate">{chat.label}</span>
                                    </div>
                                    <button 
                                        className="opacity-0 group-hover/chat:opacity-100 p-0.5 hover:bg-red-500/30 rounded transition text-red-400 hover:text-red-300 flex-shrink-0"
                                        title="Eliminar chat"
                                        onClick={(e) => { e.stopPropagation(); handleDeletePrivateChat(chat.id); }}
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            ))}
                        </>
                    )}
                </div>

                <div className="h-[52px] flex items-center px-2 justify-between border-t" style={{ backgroundColor: 'var(--color-tertiary)', borderColor: 'var(--border-color)' }}>
                    <div className="flex items-center gap-2 cursor-pointer hover:bg-black/10 p-1 rounded" onClick={() => setShowSettings(true)}>
                        <div className="relative">
                            <img src={auth.avatarUrl || defaultAvatar} className="w-8 h-8 rounded-full border" style={{ borderColor: 'var(--color-secondary)' }} />
                            <div className="absolute w-3 h-3 bg-success rounded-full bottom-0 right-0 border-2" style={{ borderColor: 'var(--color-tertiary)' }}></div>
                        </div>
                        <div className="flex flex-col justify-center">
                            <span className="text-sm font-bold truncate max-w-[80px]" style={{ color: 'var(--color-text-main)' }}>{auth.username}</span>
                            <span className="text-[10px] truncate max-w-[80px]" style={{ color: 'var(--color-text-muted)' }}>#{auth.userId}</span>
                        </div>
                    </div>
                    <div className="flex gap-1" style={{ color: 'var(--color-text-muted)' }}>
                        <button onClick={() => setShowSettings(true)} className="p-1.5 hover:bg-black/10 rounded transition"><Settings size={18} /></button>
                        <button onClick={logout} className="p-1.5 hover:bg-red-500/20 text-red-500 rounded transition"><LogOut size={18} /></button>
                    </div>
                </div>
            </div>

            <div className="flex-1 flex flex-col" style={{ backgroundColor: 'var(--bg-main)' }}>
                <div className="h-12 border-b flex items-center px-4 shadow-sm justify-between" style={{ borderColor: 'var(--border-color)' }}>
                    <div 
                        className={`flex items-center font-bold text-md truncate max-w-[400px] ${activeChannel.startsWith('group_') ? 'cursor-pointer hover:opacity-80 hover:text-primary transition' : 'cursor-default'}`} 
                        style={{ color: 'var(--color-text-main)' }}
                        onClick={() => {
                            if (activeChannel.startsWith('group_')) {
                                const g = groupChats.find(x => x.id === parseInt(activeChannel.replace('group_','')));
                                if (g) setSelectedGroupForSettings(g);
                            }
                        }}
                    >
                        {activeChannel.startsWith('group_') ? <Users size={24} className="mr-2 opacity-60" /> : (activeChannel.includes('_') ? <UserIcon size={24} className="mr-2 opacity-60" /> : <Hash size={24} className="mr-2 opacity-60" />)}
                        {activeChannel.startsWith('group_') ? groupChats.find(g => g.id === parseInt(activeChannel.replace('group_','')))?.name || 'Grupo' : (activeChannel.includes('_') ? activeChannel.replace(auth.username, '').replace('_', '') : activeChannel)}
                    </div>
                    <div className="cursor-pointer hover:opacity-80" onClick={() => {
                            if (activeChannel.startsWith('group_')) {
                                const g = groupChats.find(x => x.id === parseInt(activeChannel.replace('group_','')));
                                if (g) setSelectedGroupForSettings(g);
                            }
                        }} style={{ color: 'var(--color-text-muted)' }}><Users size={20} /></div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
                    {messages.length === 0 ? (
                        <div className="flex-1 flex flex-col justify-end pb-4">
                            <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center mb-4"><Hash size={40} color="white"/></div>
                            <h1 className="text-4xl font-bold mb-2" style={{ color: 'var(--color-text-main)' }}>¡Te damos la bienvenida!</h1>
                            <p style={{ color: 'var(--color-text-muted)' }}>Este es el comienzo de la historia en este canal.</p>
                        </div>
                    ) : (
                        messages.map((msg, idx) => (
                            <div key={idx} className="flex gap-4 px-2 py-1 -mx-2 rounded group transition-colors" style={{ ':hover': { backgroundColor: 'var(--bg-hover)' } }}>
                                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${msg.senderName}`} className="w-10 h-10 rounded-full border border-gray-500/30 cursor-pointer shadow-sm hover:opacity-80" />
                                <div className="flex flex-col w-full relative">
                                    <div className="flex items-baseline gap-2">
                                        <span className="font-medium hover:underline cursor-pointer" style={{ color: msg.senderName === auth.username ? 'var(--color-primary)' : 'var(--color-success)' }}>{msg.senderName}</span>
                                        <div className="flex items-center gap-1">
                                            <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                            {msg.senderName === auth.username && (
                                                <span className="flex items-center ml-1">
                                                    {msg.isRead ? (
                                                        <CheckCheck size={14} color="#3b82f6" />
                                                    ) : msg.isDelivered ? (
                                                        <CheckCheck size={14} color="#9ca3af" />
                                                    ) : (
                                                        <Check size={14} color="#9ca3af" />
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-end" style={{ color: 'var(--color-text-main)' }}>
                                        <div className="flex flex-col gap-1">
                                            {msg.isDeleted ? (
                                                <span className="italic opacity-60 text-sm">🚫 Mensaje eliminado</span>
                                            ) : (
                                                <>
                                                    {editingMsg?.messageId === msg.messageId ? (
                                                        <form onSubmit={handleEditMessageSubmit} className="flex gap-2">
                                                            <input type="text" value={editContent} onChange={(e) => setEditContent(e.target.value)} className="bg-black/20 p-1 rounded text-sm focus:outline-none" autoFocus />
                                                            <button type="submit" className="text-xs font-bold">Ok</button>
                                                            <button type="button" onClick={() => setEditingMsg(null)} className="text-xs">X</button>
                                                        </form>
                                                    ) : (
                                                        msg.content && <span>{msg.content} {msg.isEdited && <span className="text-[10px] opacity-50">(editado)</span>}</span>
                                                    )}
                                                    {msg.imageUrl && (
                                                      <img 
                                                          src={msg.imageUrl} 
                                                          alt="attached" 
                                                          onClick={() => setZoomedImage(msg.imageUrl)}
                                                          className="max-w-[250px] max-h-[250px] object-cover rounded shadow mt-1 border cursor-zoom-in transition-transform hover:scale-[1.02]" 
                                                          style={{ borderColor: 'var(--border-color)' }} 
                                                      />
                                                    )}
                                                </>
                                            )}
                                        </div>
                                        {msg.senderName === auth.username && !msg.isDeleted && (
                                            <div className="relative">
                                                <button onClick={() => setContextMenuMsg(contextMenuMsg === msg.messageId ? null : msg.messageId)} className="opacity-0 group-hover:opacity-100 p-1 hover:bg-black/10 rounded">⋮</button>
                                                {contextMenuMsg === msg.messageId && (
                                                    <div className="absolute right-0 top-6 bg-gray-800 border border-gray-700 rounded shadow-xl z-20 w-24">
                                                        <div className="px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700 cursor-pointer" onClick={() => { setEditContent(msg.content); setEditingMsg(msg); setContextMenuMsg(null); }}>Editar</div>
                                                        <div className="px-3 py-1.5 text-xs text-red-400 hover:bg-red-900/50 cursor-pointer" onClick={() => handleDeleteMessage(msg.messageId)}>Eliminar</div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Typing Indicator & Input Area */}
                <div className="px-4 pb-6 pt-2">
                    {isKickedFromActiveGroup ? (
                        <div className="flex flex-col items-center gap-3 p-4 rounded-lg" style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
                            <div className="flex items-center gap-3">
                                <span className="text-2xl">🚫</span>
                                <span className="font-medium" style={{ color: 'var(--color-text-muted)' }}>Ya no formas parte de este grupo. Has sido expulsado.</span>
                            </div>
                            <button 
                                onClick={() => {
                                    setGroupChats(prev => prev.filter(g => g.id !== parseInt(activeChannel.replace('group_', ''))));
                                    setActiveChannel('general');
                                }}
                                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-bold rounded transition"
                            >
                                Eliminar de mi lista
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="h-4 pl-1 mb-1">
                                {typingUsers.size > 0 && (
                                    <span className="text-xs font-bold animate-pulse" style={{ color: 'var(--color-text-muted)' }}>
                                        {Array.from(typingUsers).join(', ')} está escribiendo...
                                    </span>
                                )}
                            </div>
                            {selectedFile && (
                                <div className="mb-2 p-2 rounded shadow-sm border inline-flex items-center gap-2" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--color-text-main)' }}>
                                    <span className="text-sm px-2 text-primary font-bold">📷 {selectedFile.name}</span>
                                    <button onClick={() => { setSelectedFile(null); if(fileInputRef.current) fileInputRef.current.value = null; }} className="p-1 hover:bg-black/20 rounded opacity-70 hover:opacity-100 transition"><X size={16} /></button>
                                </div>
                            )}
                            <form onSubmit={handleSend} className="rounded-lg p-1 flex items-center shadow-sm" style={{ backgroundColor: 'var(--bg-input)' }}>
                                <button type="button" onClick={() => fileInputRef.current?.click()} className="p-2 ml-1 rounded transition-colors opacity-80 hover:opacity-100 hover:bg-black/10" style={{ color: 'var(--color-text-main)' }}>
                                    <Paperclip size={20} />
                                </button>
                                <input type="file" className="hidden" ref={fileInputRef} accept="image/*" onChange={handleFileChange} />
                                    <input 
                                    type="text"
                                    value={msgInput}
                                    onChange={handleInput}
                                    placeholder={isUploading ? "Subiendo archivo..." : `Enviar mensaje a ${activeChannel.startsWith('group_') ? 'grupo' : (activeChannel.includes('_') ? '#' + activeChannel.replace(auth.username, '').replace('_', '') : '#' + activeChannel)}`}
                                    className="bg-transparent flex-1 p-2.5 outline-none"
                                    style={{ color: 'var(--color-text-main)' }}
                                    disabled={isUploading}
                                />
                                <button type="submit" className="p-2 mr-1 rounded transition-colors opacity-80 hover:opacity-100 hover:bg-black/10" disabled={(!msgInput.trim() && !selectedFile) || isUploading} style={{ color: 'var(--color-text-main)' }}>
                                    <Send size={20} />
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>

            {showSettings && <SettingsModal auth={auth} setAuth={setAuth} onClose={() => setShowSettings(false)} />}
            {showNewChat && <NewChatModal auth={auth} onClose={() => setShowNewChat(false)} onChatCreated={handleChatCreated} />}
            {showNewGroup && <NewGroupModal auth={auth} onClose={() => setShowNewGroup(false)} onGroupCreated={(r) => { handleChatCreated(r); setGroupChats(prev => [...prev, r.group]); setActiveChannel('group_' + r.group.id); }} />}
            {selectedGroupForSettings && <GroupSettingsModal auth={auth} group={selectedGroupForSettings} onClose={() => setSelectedGroupForSettings(null)} onGroupUpdated={(updatedGroup) => {
                if (!updatedGroup) {
                    setGroupChats(prev => prev.filter(g => g.id !== selectedGroupForSettings.id));
                    setActiveChannel('general');
                    setToastMessage("El grupo ha sido eliminado o abandonaste.");
                    setSelectedGroupForSettings(null);
                } else {
                    setGroupChats(prev => prev.map(g => g.id === updatedGroup.id ? updatedGroup : g));
                    setSelectedGroupForSettings(updatedGroup);
                }
            }} />}
            {showRequestsModal && <RequestsModal 
                requests={incomingRequests} 
                groupRequests={incomingGroupRequests} 
                onClose={() => setShowRequestsModal(false)} 
                onSelect={handleAcceptRequest} 
                onGroupSelect={handleAcceptGroupRequest}
            />}

            {/* Image Zoom Modal */}
            {zoomedImage && (
                <div 
                    className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm transition-all"
                    onClick={() => setZoomedImage(null)}
                >
                    <div className="absolute top-4 right-4 text-white hover:text-red-400 cursor-pointer p-2 bg-black/50 rounded-full transition-colors">
                        <X size={32} />
                    </div>
                    <img 
                        src={zoomedImage} 
                        alt="Zoomed" 
                        className="max-w-full max-h-full object-contain rounded-lg shadow-2xl animate-in zoom-in duration-200" 
                        onClick={(e) => e.stopPropagation()} 
                    />
                </div>
            )}

            {/* Global Toast Notification */}
            {toastMessage && (
                <div className="fixed bottom-6 right-6 bg-emerald-600 text-white px-5 py-3 rounded-lg shadow-2xl z-[100] flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300">
                    <span className="font-semibold">{toastMessage}</span>
                    <button onClick={() => setToastMessage(null)} className="opacity-70 hover:opacity-100 transition"><X size={18} /></button>
                </div>
            )}

        </div>
    );
};

export default ChatApp;
