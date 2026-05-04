package com.dam.chat.backend.controller;

import com.dam.chat.backend.model.User;
import com.dam.chat.backend.repository.UserRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@CrossOrigin("*")
public class UserController {

    private final UserRepository userRepository;

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestBody UserProfileRequest request, Authentication authentication) {
        String username = authentication.getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        
        user.setAvatarUrl(request.getAvatarUrl());
        user.setBio(request.getBio());
        user.setTheme(request.getTheme());
        
        userRepository.save(user);
        return ResponseEntity.ok("Perfil actualizado correctamente");
    }

    @GetMapping("/search/{username}")
    public ResponseEntity<?> searchUser(@PathVariable("username") String username) {
        return userRepository.findByUsername(username)
            .map(u -> ResponseEntity.ok(new UserSearchDto(u.getId(), u.getUsername(), u.getAvatarUrl(), u.getBio())))
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/search/id/{id}")
    public ResponseEntity<?> searchUserById(@PathVariable("id") Long id) {
        return userRepository.findById(id)
            .map(u -> ResponseEntity.ok(new UserSearchDto(u.getId(), u.getUsername(), u.getAvatarUrl(), u.getBio())))
            .orElse(ResponseEntity.notFound().build());
    }

    @Data
    public static class UserProfileRequest {
        private String avatarUrl;
        private String bio;
        private String theme;
    }

    @Data
    public static class UserSearchDto {
        private final Long id;
        private final String username;
        private final String avatarUrl;
        private final String bio;
    }
}
