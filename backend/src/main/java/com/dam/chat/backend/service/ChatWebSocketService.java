package com.dam.chat.backend.service;

import com.dam.chat.backend.dto.WsDtos;
import com.dam.chat.backend.model.ChatRoom;
import com.dam.chat.backend.model.Message;
import com.dam.chat.backend.model.User;
import com.dam.chat.backend.repository.ChatRoomRepository;
import com.dam.chat.backend.repository.MessageRepository;
import com.dam.chat.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Date;

@Service
@RequiredArgsConstructor
public class ChatWebSocketService {

    private final SimpMessagingTemplate messagingTemplate;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ChatRoomRepository chatRoomRepository;

    public void processAndSendMessage(WsDtos.ChatMessageRequest request) {
        User sender = userRepository.findById(request.getSenderId()).orElseThrow();
        
        ChatRoom room = chatRoomRepository.findByChatId(request.getChatId())
                .orElseGet(() -> {
            ChatRoom newRoom = ChatRoom.builder()
                .chatId(request.getChatId())
                .type("PRIVATE") 
                .build();
            return chatRoomRepository.save(newRoom);
        });

        Message msg = Message.builder()
                .sender(sender)
                .chatRoom(room)
                .content(request.getContent())
                .imageUrl(request.getImageUrl())
                .timestamp(new Date())
                .isDelivered(false)
                .isRead(false)
                .build();
        messageRepository.save(msg);

        WsDtos.ChatMessageResponse response = WsDtos.ChatMessageResponse.builder()
                .messageId(msg.getId())
                .chatId(room.getChatId())
                .senderName(sender.getUsername())
                .content(msg.getContent())
                .imageUrl(msg.getImageUrl())
                .timestamp(msg.getTimestamp())
                .isDelivered(false)
                .isRead(false)
                .isDeleted(false)
                .isEdited(false)
                .build();

        messagingTemplate.convertAndSend("/topic/chat/" + room.getChatId(), response);
    }

    public void sendTypingStatus(WsDtos.TypingStatus typingStatus) {
        messagingTemplate.convertAndSend("/topic/chat/" + typingStatus.getChatId() + "/typing", typingStatus);
    }

    public void sendReadReceipt(WsDtos.ReadReceipt receipt) {
        Message msg = messageRepository.findById(receipt.getMessageId()).orElse(null);
        if (msg != null && !msg.isRead()) {
            msg.setRead(true);
            messageRepository.save(msg);
            messagingTemplate.convertAndSend("/topic/chat/" + receipt.getChatId() + "/read", receipt);
        }
    }

    public void sendDeliveryReceipt(WsDtos.DeliveryReceipt receipt) {
        Message msg = messageRepository.findById(receipt.getMessageId()).orElse(null);
        if (msg != null && !msg.isDelivered()) {
            msg.setDelivered(true);
            messageRepository.save(msg);
            messagingTemplate.convertAndSend("/topic/chat/" + receipt.getChatId() + "/delivered", receipt);
        }
    }
}
