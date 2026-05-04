package com.dam.chat.backend.repository;

import com.dam.chat.backend.model.ChatRequest;
import com.dam.chat.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ChatRequestRepository extends JpaRepository<ChatRequest, Long> {
    List<ChatRequest> findByReceiverAndStatus(User receiver, String status);
    List<ChatRequest> findBySenderAndReceiverAndStatus(User sender, User receiver, String status);
    
    @org.springframework.data.jpa.repository.Query("SELECT c FROM ChatRequest c WHERE c.status = :status AND (c.sender = :user OR c.receiver = :user)")
    List<ChatRequest> findAllByUserAndStatus(User user, String status);
}
