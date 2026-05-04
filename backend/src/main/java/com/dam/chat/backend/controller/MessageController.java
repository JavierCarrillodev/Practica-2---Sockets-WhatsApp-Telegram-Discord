package com.dam.chat.backend.controller;

import com.dam.chat.backend.model.Message;
import com.dam.chat.backend.model.User;
import com.dam.chat.backend.repository.ChatRoomRepository;
import com.dam.chat.backend.repository.MessageRepository;
import com.dam.chat.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
@CrossOrigin("*")
public class MessageController {

    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ChatRoomRepository chatRoomRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @GetMapping("/history/{chatId}")
    public ResponseEntity<?> getHistory(@PathVariable("chatId") String chatId) {
        var room = chatRoomRepository.findByChatId(chatId);
        if (room.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        List<Map<String, Object>> msgs = messageRepository.findByChatRoomIdOrderByTimestampAsc(room.get().getId())
                .stream()
                .map(m -> Map.<String, Object>of(
                    "messageId", m.getId(),
                    "chatId", chatId,
                    "senderName", m.getSender().getUsername(),
                    "content", m.getContent() != null ? m.getContent() : "",
                    "imageUrl", m.getImageUrl() != null ? m.getImageUrl() : "",
                    "timestamp", m.getTimestamp(),
                    "isDelivered", m.isDelivered(),
                    "isRead", m.isRead(),
                    "isDeleted", m.isDeleted(),
                    "isEdited", m.isEdited()
                ))
                .collect(Collectors.toList());
        return ResponseEntity.ok(msgs);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> editMessage(@PathVariable("id") Long id, @RequestBody Map<String, String> payload, Authentication auth) {
        Message message = messageRepository.findById(id).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();

        if (!message.getSender().getId().equals(requestor.getId())) {
            return ResponseEntity.status(403).body("Solo puedes editar tus propios mensajes.");
        }

        if (message.isDeleted()) {
            return ResponseEntity.status(400).body("No puedes editar un mensaje eliminado.");
        }

        message.setContent(payload.get("content"));
        message.setEdited(true);
        messageRepository.save(message);

        messagingTemplate.convertAndSend("/topic/chat/" + message.getChatRoom().getChatId() + "/edit", 
            Map.of("messageId", message.getId(), "newContent", message.getContent()));

        return ResponseEntity.ok("Mensaje editado");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteMessage(@PathVariable("id") Long id, Authentication auth) {
        Message message = messageRepository.findById(id).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();

        if (!message.getSender().getId().equals(requestor.getId())) {
            return ResponseEntity.status(403).body("Solo puedes eliminar tus propios mensajes.");
        }

        message.setContent("Este mensaje ha sido eliminado.");
        message.setDeleted(true);
        message.setImageUrl(null);
        messageRepository.save(message);

        messagingTemplate.convertAndSend("/topic/chat/" + message.getChatRoom().getChatId() + "/delete", 
            Map.of("messageId", message.getId()));

        return ResponseEntity.ok("Mensaje eliminado para todos.");
    }
}

