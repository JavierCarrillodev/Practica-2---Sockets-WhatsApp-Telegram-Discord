package com.dam.chat.backend.repository;

import com.dam.chat.backend.model.GroupInvitation;
import com.dam.chat.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GroupInvitationRepository extends JpaRepository<GroupInvitation, Long> {
    List<GroupInvitation> findByReceiver(User receiver);
}
