package com.dam.chat.backend.controller;

import com.dam.chat.backend.dto.WsDtos;
import com.dam.chat.backend.service.ChatWebSocketService;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

@Controller
@RequiredArgsConstructor
public class ChatWebSocketController {

    private final ChatWebSocketService chatWebSocketService;

    @MessageMapping("/chat.sendMessage")
    public void sendMessage(@Payload WsDtos.ChatMessageRequest chatMessage) {
        chatWebSocketService.processAndSendMessage(chatMessage);
    }

    @MessageMapping("/chat.typing")
    public void typingStatus(@Payload WsDtos.TypingStatus typingStatus) {
        chatWebSocketService.sendTypingStatus(typingStatus);
    }

    @MessageMapping("/chat.readReceipt")
    public void readReceipt(@Payload WsDtos.ReadReceipt readReceipt) {
        chatWebSocketService.sendReadReceipt(readReceipt);
    }

    @MessageMapping("/chat.deliveryReceipt")
    public void deliveryReceipt(@Payload WsDtos.DeliveryReceipt deliveryReceipt) {
        chatWebSocketService.sendDeliveryReceipt(deliveryReceipt);
    }
}
