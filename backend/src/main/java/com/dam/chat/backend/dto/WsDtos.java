package com.dam.chat.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.Date;
import com.fasterxml.jackson.annotation.JsonProperty;

public class WsDtos {

    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class ChatMessageRequest {
        private String chatId;
        private Long senderId;
        private String content;
        private String imageUrl;
        // Opcional para enviar autodestrucción
        private Integer expiresInSeconds;
    }

    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class ChatMessageResponse {
        private Long messageId;
        private String chatId;
        private String senderName;
        private String content;
        private String imageUrl;
        private Date timestamp;
        @JsonProperty("isRead")
        private boolean isRead;
        
        @JsonProperty("isDelivered")
        private boolean isDelivered;
        
        @JsonProperty("isDeleted")
        private boolean isDeleted;
        
        @JsonProperty("isEdited")
        private boolean isEdited;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class TypingStatus {
        private String chatId;
        private String username;
        private boolean isTyping;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class ReadReceipt {
        private String chatId;
        private Long messageId;
        private String username;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class DeliveryReceipt {
        private String chatId;
        private Long messageId;
        private String username;
    }
}
