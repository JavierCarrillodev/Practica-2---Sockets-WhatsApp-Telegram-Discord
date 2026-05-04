package com.dam.chat.backend.repository;

import com.dam.chat.backend.model.ChatGroup;
import com.dam.chat.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ChatGroupRepository extends JpaRepository<ChatGroup, Long> {
    List<ChatGroup> findByMembersContaining(User user);
}
