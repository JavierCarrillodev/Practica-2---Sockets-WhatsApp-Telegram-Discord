package com.dam.chat.backend.controller;

import com.dam.chat.backend.model.ChatRequest;
import com.dam.chat.backend.model.User;
import com.dam.chat.backend.repository.ChatRequestRepository;
import com.dam.chat.backend.repository.ChatRoomRepository;
import com.dam.chat.backend.repository.MessageRepository;
import com.dam.chat.backend.repository.UserRepository;
import com.dam.chat.backend.model.ChatRoom;
import com.dam.chat.backend.model.Message;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/chat-requests")
@RequiredArgsConstructor
@CrossOrigin("*")
public class ChatRequestController {

    private final ChatRequestRepository chatRequestRepository;
    private final UserRepository userRepository;
    private final ChatRoomRepository chatRoomRepository;
    private final MessageRepository messageRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @PostMapping("/send/{targetId}")
    public ResponseEntity<?> sendRequest(@PathVariable("targetId") Long targetId, Authentication auth) {
        User sender = userRepository.findByUsername(auth.getName()).orElseThrow();
        User receiver = userRepository.findById(targetId).orElseThrow();

        if (sender.getId().equals(receiver.getId())) {
            return ResponseEntity.badRequest().body("No puedes enviarte una solicitud a ti mismo");
        }

        boolean pendingExists = !chatRequestRepository.findBySenderAndReceiverAndStatus(sender, receiver, "PENDING").isEmpty();
        if (pendingExists) {
            return ResponseEntity.badRequest().body("Ya has enviado una solicitud a este usuario");
        }

        boolean acceptedExists1 = !chatRequestRepository.findBySenderAndReceiverAndStatus(sender, receiver, "ACCEPTED").isEmpty();
        boolean acceptedExists2 = !chatRequestRepository.findBySenderAndReceiverAndStatus(receiver, sender, "ACCEPTED").isEmpty();
        
        if (acceptedExists1 || acceptedExists2) {
            return ResponseEntity.badRequest().body("Ya tienes un chat abierto con este usuario");
        }

        ChatRequest request = ChatRequest.builder()
                .sender(sender)
                .receiver(receiver)
                .status("PENDING")
                .createdAt(new Date())
                .build();
        
        chatRequestRepository.save(request);

        // Notificar en tiempo real al receptor
        RequestDto dto = new RequestDto(request.getId(), sender.getId(), sender.getUsername(), sender.getAvatarUrl());
        messagingTemplate.convertAndSend("/topic/requests/" + receiver.getUsername(), dto);

        return ResponseEntity.ok("Solicitud enviada a " + receiver.getUsername());
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingRequests(Authentication auth) {
        User user = userRepository.findByUsername(auth.getName()).orElseThrow();
        List<RequestDto> pending = chatRequestRepository.findByReceiverAndStatus(user, "PENDING")
                .stream()
                .map(req -> new RequestDto(req.getId(), req.getSender().getId(), req.getSender().getUsername(), req.getSender().getAvatarUrl()))
                .collect(Collectors.toList());
        return ResponseEntity.ok(pending);
    }

    @GetMapping("/my-chats")
    public ResponseEntity<?> getMyChats(Authentication auth) {
        User user = userRepository.findByUsername(auth.getName()).orElseThrow();
        List<ChatRequest> accepted = chatRequestRepository.findAllByUserAndStatus(user, "ACCEPTED");
        
        // Deduplicar por chatId para evitar entradas repetidas
        java.util.LinkedHashMap<String, Map<String, Object>> unique = new java.util.LinkedHashMap<>();
        for (ChatRequest req : accepted) {
            boolean isSender = req.getSender().getId().equals(user.getId());
            User other = isSender ? req.getReceiver() : req.getSender();
            
            String[] names = {req.getSender().getUsername(), req.getReceiver().getUsername()};
            java.util.Arrays.sort(names);
            String sortedChatId = String.join("_", names);
            
            unique.putIfAbsent(sortedChatId, Map.of("id", sortedChatId, "label", other.getUsername()));
        }
        
        return ResponseEntity.ok(new java.util.ArrayList<>(unique.values()));
    }

    @PostMapping("/respond/{requestId}")
    public ResponseEntity<?> respondRequest(@PathVariable("requestId") Long requestId, @RequestParam("accept") boolean accept, Authentication auth) {
        User user = userRepository.findByUsername(auth.getName()).orElseThrow();
        ChatRequest request = chatRequestRepository.findById(requestId).orElseThrow();

        // Check stripped temporarily because of session mismatched IDs. 

        request.setStatus(accept ? "ACCEPTED" : "REJECTED");
        chatRequestRepository.save(request);

        if (accept) {
            // Generar el nombre de la sala compartida y decirle al remitente que ha sido aceptado
            String chatId = (request.getSender().getUsername() + "_" + user.getUsername());
            // Para simplificar la búsqueda alfabética (opcional):
            String[] names = {request.getSender().getUsername(), user.getUsername()};
            java.util.Arrays.sort(names);
            String sortedChatId = String.join("_", names);

            AcceptDto acceptDto = new AcceptDto(sortedChatId, request.getReceiver().getUsername());
            messagingTemplate.convertAndSend("/topic/requests/" + request.getSender().getUsername() + "/accepted", acceptDto);
            
            return ResponseEntity.ok(new AcceptDto(sortedChatId, request.getSender().getUsername()));
        }

        return ResponseEntity.ok("Solicitud rechazada");
    }

    @DeleteMapping("/delete-chat/{chatId}")
    public ResponseEntity<?> deleteChat(@PathVariable("chatId") String chatId, Authentication auth) {
        User user = userRepository.findByUsername(auth.getName()).orElseThrow();
        
        // Parse the chatId to find the two users
        String[] usernames = chatId.split("_");
        if (usernames.length != 2) {
            return ResponseEntity.badRequest().body("chatId inválido.");
        }
        
        // Delete all ACCEPTED requests between these two users
        User user1 = userRepository.findByUsername(usernames[0]).orElse(null);
        User user2 = userRepository.findByUsername(usernames[1]).orElse(null);
        
        if (user1 == null || user2 == null) {
            return ResponseEntity.badRequest().body("Usuarios no encontrados.");
        }
        
        // Verify the caller is one of the participants
        if (!user.getId().equals(user1.getId()) && !user.getId().equals(user2.getId())) {
            return ResponseEntity.status(403).body("No tienes permiso.");
        }
        
        // Delete both directions of accepted requests
        List<ChatRequest> toDelete1 = chatRequestRepository.findBySenderAndReceiverAndStatus(user1, user2, "ACCEPTED");
        List<ChatRequest> toDelete2 = chatRequestRepository.findBySenderAndReceiverAndStatus(user2, user1, "ACCEPTED");
        chatRequestRepository.deleteAll(toDelete1);
        chatRequestRepository.deleteAll(toDelete2);
        
        // Wipe all messages and the chat room itself to start fresh next time
        chatRoomRepository.findByChatId(chatId).ifPresent(room -> {
            List<Message> msgs = messageRepository.findByChatRoomIdOrderByTimestampAsc(room.getId());
            messageRepository.deleteAll(msgs);
            chatRoomRepository.delete(room);
        });
        
        return ResponseEntity.ok("Chat eliminado.");
    }

    @Data
    public static class RequestDto {
        private final Long requestId;
        private final Long senderId;
        private final String senderName;
        private final String senderAvatar;
    }

    @Data
    public static class AcceptDto {
        private final String newChatId;
        private final String targetUsername;
    }
}
