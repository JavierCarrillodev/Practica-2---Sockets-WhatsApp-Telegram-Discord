package com.dam.chat.backend.controller;

import com.dam.chat.backend.model.ChatGroup;
import com.dam.chat.backend.model.User;
import com.dam.chat.backend.repository.ChatGroupRepository;
import com.dam.chat.backend.repository.UserRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/groups")
@RequiredArgsConstructor
@CrossOrigin("*")
public class GroupController {

    private final ChatGroupRepository chatGroupRepository;
    private final UserRepository userRepository;
    private final com.dam.chat.backend.repository.GroupInvitationRepository groupInvitationRepository;
    private final org.springframework.messaging.simp.SimpMessagingTemplate messagingTemplate;

    @PostMapping("/create")
    public ResponseEntity<?> createGroup(@RequestBody CreateGroupRequest request, Authentication auth) {
        User owner = userRepository.findByUsername(auth.getName()).orElseThrow();
        
        Set<User> members = new HashSet<>();
        members.add(owner);
        
        Set<User> admins = new HashSet<>();
        admins.add(owner);

        ChatGroup group = ChatGroup.builder()
                .name(request.getName())
                .owner(owner)
                .members(members)
                .admins(admins)
                .createdAt(new Date())
                .build();

        chatGroupRepository.save(group);

        // Enviar invitaciones a los miembros seleccionados en vez de meterlos a la fuerza
        if (request.getMemberIds() != null) {
            for (Long id : request.getMemberIds()) {
                userRepository.findById(id).ifPresent(invitedUser -> {
                    com.dam.chat.backend.model.GroupInvitation inv = com.dam.chat.backend.model.GroupInvitation.builder()
                            .group(group)
                            .sender(owner)
                            .receiver(invitedUser)
                            .createdAt(new Date())
                            .build();
                    groupInvitationRepository.save(inv);
                    
                    // Notificar al invitado por WebSocket
                    messagingTemplate.convertAndSend("/topic/group-requests/" + invitedUser.getUsername(),
                        Map.of("invitationId", inv.getId(), "groupName", group.getName(), "senderName", owner.getUsername(), "groupId", group.getId()));
                });
            }
        }

        return ResponseEntity.ok(convertToDto(group, owner));
    }

    @PostMapping("/{groupId}/invite-member/{userId}")
    public ResponseEntity<?> inviteMember(@PathVariable Long groupId, @PathVariable Long userId, Authentication auth) {
        ChatGroup group = chatGroupRepository.findById(groupId).orElseThrow();
        User newMember = userRepository.findById(userId).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();

        if (!group.getMembers().contains(requestor)) {
            return ResponseEntity.status(403).body("No eres miembro de este grupo.");
        }

        if (group.getMembers().contains(newMember)) {
            return ResponseEntity.status(400).body("Ya es miembro.");
        }
        
        com.dam.chat.backend.model.GroupInvitation inv = com.dam.chat.backend.model.GroupInvitation.builder()
                .group(group)
                .sender(requestor)
                .receiver(newMember)
                .createdAt(new Date())
                .build();
        groupInvitationRepository.save(inv);
        
        // Emitir WebSocket
        messagingTemplate.convertAndSend("/topic/group-requests/" + newMember.getUsername(), 
            Map.of("invitationId", inv.getId(), "groupName", group.getName(), "senderName", requestor.getUsername(), "groupId", group.getId()));
        
        return ResponseEntity.ok("Invitación enviada.");
    }
    
    @PostMapping("/invitations/{invitationId}/respond")
    public ResponseEntity<?> respondInvitation(@PathVariable Long invitationId, @RequestParam boolean accept, Authentication auth) {
        com.dam.chat.backend.model.GroupInvitation inv = groupInvitationRepository.findById(invitationId).orElseThrow();
        User responder = userRepository.findByUsername(auth.getName()).orElseThrow();
        
        if (!inv.getReceiver().getId().equals(responder.getId())) {
             return ResponseEntity.status(403).body("No es tu invitación.");
        }
        
        if (accept) {
            ChatGroup group = inv.getGroup();
            group.getMembers().add(responder);
            chatGroupRepository.save(group);
            
            // Notificar al que acepta para que le aparezca el grupo en su sidebar
            messagingTemplate.convertAndSend("/topic/group-requests/" + responder.getUsername() + "/accepted",
                 convertToDto(group, responder));
            
            // Notificar a TODOS los miembros existentes para que actualicen la lista de integrantes
            for (User member : group.getMembers()) {
                messagingTemplate.convertAndSend("/topic/group-updated/" + member.getUsername(),
                    convertToDto(group, member));
            }
        }
        
        groupInvitationRepository.delete(inv);
        return ResponseEntity.ok("Respondida con éxito.");
    }

    @GetMapping("/invitations")
    public ResponseEntity<?> getMyInvitations(Authentication auth) {
        User user = userRepository.findByUsername(auth.getName()).orElseThrow();
        return ResponseEntity.ok(groupInvitationRepository.findByReceiver(user).stream().map(i -> 
            Map.of("invitationId", i.getId(), "groupName", i.getGroup().getName(), "senderName", i.getSender().getUsername(), "groupId", i.getGroup().getId())
        ).collect(Collectors.toList()));
    }

    @PutMapping("/{groupId}/name")
    public ResponseEntity<?> changeGroupName(@PathVariable Long groupId, @RequestBody Map<String, String> payload, Authentication auth) {
        ChatGroup group = chatGroupRepository.findById(groupId).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();

        if (!group.getAdmins().contains(requestor)) {
            return ResponseEntity.status(403).body("Solo los administradores pueden cambiar el nombre del grupo.");
        }

        group.setName(payload.get("name"));
        chatGroupRepository.save(group);

        return ResponseEntity.ok(convertToDto(group, requestor));
    }

    @DeleteMapping("/{groupId}/kick/{userId}")
    public ResponseEntity<?> kickMember(@PathVariable Long groupId, @PathVariable Long userId, Authentication auth) {
        ChatGroup group = chatGroupRepository.findById(groupId).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();
        User target = userRepository.findById(userId).orElseThrow();

        // 1. Un usuario se va por sí mismo
        if (requestor.getId().equals(target.getId())) {
            if (group.getOwner().getId().equals(requestor.getId())) {
                return ResponseEntity.status(400).body("El creador no puede abandonar el grupo sin disolverlo.");
            }
            group.getMembers().remove(requestor);
            group.getAdmins().remove(requestor);
            chatGroupRepository.save(group);
            return ResponseEntity.ok("Has salido del grupo.");
        }

        // 2. Un usuario intenta echar a otro
        if (!group.getAdmins().contains(requestor)) {
            return ResponseEntity.status(403).body("Solo los administradores pueden expulsar.");
        }

        if (group.getOwner().getId().equals(target.getId())) {
            return ResponseEntity.status(403).body("No se puede expulsar al creador del grupo.");
        }

        // Si intenta echar a un administrador, tiene que ser el PROPIETARIO
        if (group.getAdmins().contains(target) && !group.getOwner().getId().equals(requestor.getId())) {
            return ResponseEntity.status(403).body("Solo el propietario puede expulsar a otros administradores.");
        }

        group.getMembers().remove(target);
        group.getAdmins().remove(target);
        chatGroupRepository.save(group);
        
        // Notificar al expulsado
        messagingTemplate.convertAndSend("/topic/group-kicked/" + target.getUsername(),
            Map.of("groupId", group.getId(), "groupName", group.getName()));
        
        // Notificar a los miembros restantes para que actualicen la lista
        for (User member : group.getMembers()) {
            messagingTemplate.convertAndSend("/topic/group-updated/" + member.getUsername(),
                convertToDto(group, member));
        }
        
        return ResponseEntity.ok(convertToDto(group, requestor));
    }

    @PostMapping("/{groupId}/promote/{userId}")
    public ResponseEntity<?> promoteMember(@PathVariable Long groupId, @PathVariable Long userId, Authentication auth) {
        ChatGroup group = chatGroupRepository.findById(groupId).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();
        User target = userRepository.findById(userId).orElseThrow();

        // Solo el propietario o los admins pueden promover a otros.
        if (!group.getAdmins().contains(requestor)) {
            return ResponseEntity.status(403).body("Solo los administradores pueden promover a usuarios.");
        }

        if (!group.getMembers().contains(target)) {
            return ResponseEntity.status(404).body("El usuario no pertenece al grupo.");
        }

        group.getAdmins().add(target);
        chatGroupRepository.save(group);
        return ResponseEntity.ok(convertToDto(group, requestor));
    }

    @PutMapping("/{groupId}/avatar")
    public ResponseEntity<?> changeGroupAvatar(@PathVariable Long groupId, @RequestBody Map<String, String> payload, Authentication auth) {
        ChatGroup group = chatGroupRepository.findById(groupId).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();

        if (!group.getAdmins().contains(requestor)) {
            return ResponseEntity.status(403).body("Solo los administradores pueden cambiar la foto del grupo.");
        }

        group.setAvatarUrl(payload.get("avatarUrl"));
        chatGroupRepository.save(group);

        return ResponseEntity.ok(convertToDto(group, requestor));
    }

    @DeleteMapping("/{groupId}")
    public ResponseEntity<?> deleteGroup(@PathVariable Long groupId, Authentication auth) {
        ChatGroup group = chatGroupRepository.findById(groupId).orElseThrow();
        User requestor = userRepository.findByUsername(auth.getName()).orElseThrow();

        if (!group.getOwner().getId().equals(requestor.getId())) {
            return ResponseEntity.status(403).body("Solo el creador absoluto puede disolver el grupo completo.");
        }

        // Notificar a TODOS los miembros de que el grupo ha sido eliminado
        for (User member : group.getMembers()) {
            messagingTemplate.convertAndSend("/topic/group-deleted/" + member.getUsername(),
                Map.of("groupId", group.getId(), "groupName", group.getName()));
        }

        chatGroupRepository.delete(group);
        return ResponseEntity.ok("Grupo disuelto correctamente.");
    }

    @GetMapping("/my-groups")
    public ResponseEntity<List<GroupDto>> getMyGroups(Authentication auth) {
        User user = userRepository.findByUsername(auth.getName()).orElseThrow();
        List<GroupDto> myGroups = chatGroupRepository.findByMembersContaining(user)
                .stream()
                .map(g -> convertToDto(g, user))
                .collect(Collectors.toList());
        return ResponseEntity.ok(myGroups);
    }

    private GroupDto convertToDto(ChatGroup group, User viewer) {
        List<GroupMemberDto> memberDtos = group.getMembers().stream()
                .map(m -> new GroupMemberDto(
                        m.getId(), 
                        m.getUsername(), 
                        m.getAvatarUrl(),
                        group.getOwner().getId().equals(m.getId()),
                        group.getAdmins().contains(m)
                ))
                .collect(Collectors.toList());
                
        boolean amIAdmin = group.getAdmins().contains(viewer);
        boolean amIOwner = group.getOwner().getId().equals(viewer.getId());
        
        return new GroupDto(group.getId(), group.getName(), group.getAvatarUrl(), group.getOwner().getId(), amIAdmin, amIOwner, memberDtos);
    }

    @Data
    public static class CreateGroupRequest {
        private String name;
        private List<Long> memberIds;
    }

    @Data
    public static class GroupDto {
        private final Long id;
        private final String name;
        private final String avatarUrl;
        private final Long ownerId;
        private final boolean callerIsAdmin;
        private final boolean callerIsOwner;
        private final List<GroupMemberDto> members;
    }

    @Data
    public static class GroupMemberDto {
        private final Long id;
        private final String username;
        private final String avatarUrl;
        private final boolean isOwner;
        private final boolean isAdmin;
    }
}
