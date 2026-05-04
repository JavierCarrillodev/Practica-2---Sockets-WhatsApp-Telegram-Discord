package com.dam.chat.backend.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "chat_rooms")
public class ChatRoom {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Room name or "PRIVATE"
    private String name;

    // e.g. PUBLIC, PRIVATE
    private String type;

    // For private 1v1 chats, combining userId1_userId2
    private String chatId;
}
