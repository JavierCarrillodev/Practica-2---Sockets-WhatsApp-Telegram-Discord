package com.dam.chat.backend.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "messages")
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "sender_id", nullable = false)
    private User sender;

    @ManyToOne
    @JoinColumn(name = "chat_room_id", nullable = false)
    private ChatRoom chatRoom;

    @Column(columnDefinition = "TEXT")
    private String content;

    private String imageUrl;

    private Date timestamp;

    @Column(name = "is_read", nullable = false)
    private boolean isRead = false;

    @Column(name = "is_delivered", nullable = false, columnDefinition = "boolean default false")
    private boolean isDelivered = false;

    @Column(name = "is_deleted")
    private boolean isDeleted = false;

    @Column(name = "is_edited")
    private boolean isEdited = false;
    
    // For autodestruct messages
    private Date expiresAt;

}
