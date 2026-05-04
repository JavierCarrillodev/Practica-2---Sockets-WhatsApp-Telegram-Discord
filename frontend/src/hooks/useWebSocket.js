import { useState, useEffect, useCallback } from 'react';
import SockJS from 'sockjs-client/dist/sockjs';
import { Client } from '@stomp/stompjs';
import api from '../api';

export const useWebSocket = (chatId, username, userId) => {
    const [stompClient, setStompClient] = useState(null);
    const [messages, setMessages] = useState([]);
    const [typingUsers, setTypingUsers] = useState(new Set());
    const [incomingRequests, setIncomingRequests] = useState([]);
    const [acceptedRequests, setAcceptedRequests] = useState([]);
    const [incomingGroupRequests, setIncomingGroupRequests] = useState([]);
    const [acceptedGroupRequests, setAcceptedGroupRequests] = useState([]);
    const [deletedGroups, setDeletedGroups] = useState([]);
    const [updatedGroups, setUpdatedGroups] = useState([]);
    const [kickedFromGroup, setKickedFromGroup] = useState(null);

    useEffect(() => {
        if (!chatId) return;

        // Cargar historial de mensajes de la base de datos al entrar en un chat
        api.get(`/messages/history/${chatId}`).then(({ data }) => {
            setMessages(data);
        }).catch(() => {
            setMessages([]);
        });

        const socket = new SockJS('http://localhost:8087/ws');
        const client = new Client({
            webSocketFactory: () => socket,
            onConnect: () => {
                console.log('Connected to WS');
                
                // Suscripción al chat general/privado
                client.subscribe(`/topic/chat/${chatId}`, (message) => {
                    const receivedMsg = JSON.parse(message.body);
                    setMessages((prev) => [...prev, receivedMsg]);
                    
                    // Si recibo un nuevo mensaje de otra persona, enviar check de entregado
                    if(receivedMsg.senderName !== username) {
                       sendDeliveryReceipt(receivedMsg.messageId, client);
                    }
                });

                // Suscripción a eventos "Escribiendo"
                client.subscribe(`/topic/chat/${chatId}/typing`, (message) => {
                    const status = JSON.parse(message.body);
                    if (status.username !== username) {
                        setTypingUsers((prev) => {
                            const newSet = new Set(prev);
                            if (status.isTyping) newSet.add(status.username);
                            else newSet.delete(status.username);
                            return newSet;
                        });
                    }
                });

                // Suscripción al tick entregado
                client.subscribe(`/topic/chat/${chatId}/delivered`, (message) => {
                    const receipt = JSON.parse(message.body);
                    setMessages(prev => prev.map(msg => 
                        msg.messageId === receipt.messageId ? { ...msg, isDelivered: true } : msg
                    ));
                });

                // Suscripción al doble tick leído
                client.subscribe(`/topic/chat/${chatId}/read`, (message) => {
                    const receipt = JSON.parse(message.body);
                    setMessages(prev => prev.map(msg => 
                        msg.messageId === receipt.messageId ? { ...msg, isRead: true } : msg
                    ));
                });

                // Suscripción a borrado de mensaje
                client.subscribe(`/topic/chat/${chatId}/delete`, (message) => {
                    const payload = JSON.parse(message.body);
                    setMessages(prev => prev.map(msg => 
                        msg.messageId === payload.messageId ? { ...msg, isDeleted: true, content: "Este mensaje ha sido eliminado.", imageUrl: null } : msg
                    ));
                });

                // Suscripción a edición de mensaje
                client.subscribe(`/topic/chat/${chatId}/edit`, (message) => {
                    const payload = JSON.parse(message.body);
                    setMessages(prev => prev.map(msg => 
                        msg.messageId === payload.messageId && !msg.isDeleted ? { ...msg, isEdited: true, content: payload.newContent } : msg
                    ));
                });

                // Suscripción a nuevas solicitudes de chat
                if (username) {
                    client.subscribe(`/topic/requests/${username}`, (message) => {
                        const newReq = JSON.parse(message.body);
                        setIncomingRequests(prev => [...prev, newReq]);
                    });

                    // Suscripción a cuando aceptan nuestra solicitud
                    client.subscribe(`/topic/requests/${username}/accepted`, (message) => {
                        const accepted = JSON.parse(message.body);
                        setAcceptedRequests(prev => [...prev, accepted]);
                    });
                }
                
                // Suscripción a nuevas solicitudes de grupo
                if (username) {
                    client.subscribe(`/topic/group-requests/${username}`, (message) => {
                        const newReq = JSON.parse(message.body);
                        setIncomingGroupRequests(prev => [...prev, newReq]);
                    });

                    // Suscripción a cuando nosotros aceptamos un grupo
                    client.subscribe(`/topic/group-requests/${username}/accepted`, (message) => {
                        const groupDto = JSON.parse(message.body);
                        setAcceptedGroupRequests(prev => [...prev, groupDto]);
                    });

                    // Suscripción a grupos eliminados
                    client.subscribe(`/topic/group-deleted/${username}`, (message) => {
                        const payload = JSON.parse(message.body);
                        setDeletedGroups(prev => [...prev, payload]);
                    });

                    // Suscripción a grupo actualizado (nuevo miembro se unió)
                    client.subscribe(`/topic/group-updated/${username}`, (message) => {
                        const groupDto = JSON.parse(message.body);
                        setUpdatedGroups(prev => [...prev, groupDto]);
                    });

                    // Suscripción a expulsión de grupo
                    client.subscribe(`/topic/group-kicked/${username}`, (message) => {
                        const payload = JSON.parse(message.body);
                        setKickedFromGroup(payload);
                    });
                }
            },
        });

        client.activate();
        setStompClient(client);

        return () => {
            if (client) client.deactivate();
        };
    }, [chatId]);

    const sendMessage = useCallback((content, imageUrl = null) => {
        if (stompClient && stompClient.connected) {
            stompClient.publish({
                destination: '/app/chat.sendMessage',
                body: JSON.stringify({ chatId, senderId: parseInt(userId, 10), content, imageUrl }),
            });
        }
    }, [stompClient, chatId]);

    const sendTypingStatus = useCallback((isTyping) => {
        if (stompClient && stompClient.connected) {
            stompClient.publish({
                destination: '/app/chat.typing',
                body: JSON.stringify({ chatId, username, isTyping }),
            });
        }
    }, [stompClient, chatId, username]);

    const sendReadReceipt = useCallback((messageId, clientRef = stompClient) => {
        if (clientRef && clientRef.connected) {
            clientRef.publish({
                destination: '/app/chat.readReceipt',
                body: JSON.stringify({ chatId, messageId, username }),
            });
        }
    }, [stompClient, chatId, username]);

    const sendDeliveryReceipt = useCallback((messageId, clientRef = stompClient) => {
        if (clientRef && clientRef.connected) {
            clientRef.publish({
                destination: '/app/chat.deliveryReceipt',
                body: JSON.stringify({ chatId, messageId, username }),
            });
        }
    }, [stompClient, chatId, username]);

    return { messages, setMessages, typingUsers, wsIncomingReqs: incomingRequests, setWsIncomingReqs: setIncomingRequests, wsAcceptedReqs: acceptedRequests, setWsAcceptedReqs: setAcceptedRequests, incomingGroupRequests, setIncomingGroupRequests, acceptedGroupRequests, setAcceptedGroupRequests, deletedGroups, setDeletedGroups, updatedGroups, setUpdatedGroups, kickedFromGroup, setKickedFromGroup, sendMessage, sendTypingStatus, sendReadReceipt };
};
