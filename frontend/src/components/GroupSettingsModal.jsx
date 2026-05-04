import React, { useState, useRef } from 'react';
import { X, Shield, ShieldAlert, UserMinus, User, Edit2, Check, LogOut, Camera, Trash, Search, UserPlus } from 'lucide-react';
import api from '../api';
import ConfirmModal from './ConfirmModal';

const InviteMemberSection = ({ groupId, existingMembers, onInvited, onError }) => {
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(null);

    const handleInvite = async (e) => {
        e.preventDefault();
        if (!search.trim()) return;
        setLoading(true);
        setSuccess(null);
        onError(null);

        try {
            // Buscar usuario
            let url = `/users/search/${search}`;
            if (!isNaN(search)) url = `/users/search/id/${search}`;
            const { data: user } = await api.get(url);

            // Verificar que no sea ya miembro
            if (existingMembers.find(m => m.id === user.id)) {
                onError('Este usuario ya es miembro del grupo.');
                setLoading(false);
                return;
            }

            // Enviar invitación
            await api.post(`/groups/${groupId}/invite-member/${user.id}`);
            setSuccess(`Invitación enviada a ${user.username}`);
            setSearch('');
            setTimeout(() => setSuccess(null), 4000);
            onInvited();
        } catch (err) {
            const msg = err.response?.data;
            onError(typeof msg === 'string' ? msg : 'Usuario no encontrado o error al invitar.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-tertiary p-3 rounded-lg border border-gray-700/50">
            <label className="text-xs font-bold text-gray-400 mb-2 flex items-center gap-1 uppercase"><UserPlus size={14}/> Invitar Miembro</label>
            <form onSubmit={handleInvite} className="flex gap-2 mt-1">
                <div className="flex items-center bg-secondary rounded border border-gray-700 px-2 flex-1">
                    <Search size={16} className="text-gray-400 flex-shrink-0" />
                    <input
                        type="text"
                        className="w-full bg-transparent p-2 text-white text-sm focus:outline-none"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="ID o nombre de usuario..."
                        disabled={loading}
                    />
                </div>
                <button type="submit" disabled={loading || !search.trim()} className="px-3 py-2 bg-primary hover:bg-indigo-500 rounded text-sm text-white font-bold transition disabled:opacity-50">
                    {loading ? '...' : 'Invitar'}
                </button>
            </form>
            {success && <p className="text-xs text-green-400 mt-2">✅ {success}</p>}
        </div>
    );
};

const GroupSettingsModal = ({ auth, group, onClose, onGroupUpdated }) => {
    const fileInputRef = useRef(null);
    const [nameEditing, setNameEditing] = useState(false);
    const [groupName, setGroupName] = useState(group.name);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [confirmDialog, setConfirmDialog] = useState(null); // { title, message, onConfirm, isDestructive }

    const amIAdmin = group.callerIsAdmin;
    const amIOwner = group.callerIsOwner;

    const handleSaveName = async () => {
        if (!groupName.trim()) return;
        setLoading(true);
        setError(null);
        try {
            const { data } = await api.put(`/groups/${group.id}/name`, { name: groupName });
            onGroupUpdated(data);
            setNameEditing(false);
        } catch (err) {
            setError(err.response?.data || "Error al cambiar el nombre.");
        } finally {
            setLoading(false);
        }
    };

    const promptKick = (userId, isSelf = false) => {
        setConfirmDialog({
            title: isSelf ? "Abandonar Grupo" : "Expulsar Miembro",
            message: isSelf ? "¿Estás seguro de que quieres dejar este grupo? Ya no recibirás sus mensajes." : "Este usuario será eliminado del grupo inmediatamente. ¿Continuar?",
            isDestructive: true,
            confirmText: isSelf ? "Salir del Grupo" : "Expulsar",
            onConfirm: () => executeKick(userId, isSelf)
        });
    };

    const executeKick = async (userId, isSelf) => {
        setLoading(true);
        setError(null);
        try {
            const { data } = await api.delete(`/groups/${group.id}/kick/${userId}`);
            if (isSelf) {
                onGroupUpdated(null); 
                onClose();
            } else {
                onGroupUpdated(data);
            }
        } catch (err) {
            setError(err.response?.data || "Error expulsando al usuario.");
        } finally {
            setLoading(false);
        }
    };

    const promptPromote = (userId) => {
        setConfirmDialog({
            title: "Ascender a Administrador",
            message: "Este usuario podrá cambiar el nombre del grupo y expulsar a miembros normales. ¿Estás seguro?",
            isDestructive: false,
            confirmText: "Hacer Admin",
            onConfirm: () => executePromote(userId)
        });
    };

    const executePromote = async (userId) => {
        setLoading(true);
        setError(null);
        try {
            const { data } = await api.post(`/groups/${group.id}/promote/${userId}`);
            onGroupUpdated(data);
        } catch (err) {
            setError(err.response?.data || "Error al promover al usuario.");
        } finally {
            setLoading(false);
        }
    };

    const promptDeleteGroup = () => {
        setConfirmDialog({
            title: "Disolver Grupo para Siempre",
            message: "Esta acción es irreversible. Se eliminarán todos los miembros y el grupo desaparecerá para todos. ¿Estás completamente seguro?",
            isDestructive: true,
            confirmText: "Destruir Grupo",
            onConfirm: () => executeDeleteGroup()
        });
    };

    const executeDeleteGroup = async () => {
        setLoading(true);
        setError(null);
        try {
            await api.delete(`/groups/${group.id}`);
            onGroupUpdated(null); // Return null to remove it from sidebar
            onClose();
        } catch (err) {
            setError(err.response?.data || "Error crítico al intentar disolver el grupo.");
        } finally {
            setLoading(false);
        }
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setLoading(true);
        setError(null);
        const formData = new FormData();
        formData.append('file', file);

        try {
            // Re-using the /api/files/upload endpoint to get the file URL
            const uploadRes = await api.post('/files/upload', formData);
            const imageUrl = uploadRes.data.imageUrl;

            // Update Group Avatar
            const { data } = await api.put(`/groups/${group.id}/avatar`, { avatarUrl: imageUrl });
            onGroupUpdated(data);
        } catch (err) {
            setError("Error al subir la imagen del grupo.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-secondary w-[450px] rounded-lg shadow-xl overflow-hidden flex flex-col text-gray-200">
                <div className="flex justify-between items-center p-4 border-b border-gray-700/50">
                    <div className="flex items-center gap-2">
                        <ShieldAlert size={20} className="text-primary" />
                        <h2 className="text-xl font-bold font-sans">Configuración de Grupo</h2>
                    </div>
                    <button onClick={onClose} className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition"><X size={20}/></button>
                </div>
                
                <div className="p-6 flex flex-col gap-5">
                    {error && <div className="p-3 text-sm text-red-400 bg-red-900/30 rounded border border-red-800/50">{error}</div>}

                    {/* Editor de Nombre y Avatar */}
                    <div className="bg-tertiary p-4 rounded-lg border border-gray-700/50 flex flex-col gap-4">
                        <div className="flex items-center gap-4">
                            <div className="relative group/avatar cursor-pointer flex-shrink-0" onClick={() => amIAdmin && fileInputRef.current?.click()}>
                                <img src={group.avatarUrl || `https://api.dicebear.com/7.x/identicon/svg?seed=${group.name}`} alt="avatar" className="w-16 h-16 rounded-xl object-cover bg-black/20" />
                                {amIAdmin && (
                                    <div className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover/avatar:opacity-100 transition flex items-center justify-center">
                                        <Camera size={20} className="text-white" />
                                    </div>
                                )}
                                <input type="file" ref={fileInputRef} onChange={handleAvatarChange} className="hidden" accept="image/*" />
                            </div>
                            
                            <div className="flex-1">
                                <label className="text-xs font-bold text-gray-400 mb-1 block uppercase">Nombre del Grupo</label>
                                <div className="flex items-center gap-2">
                                    {nameEditing ? (
                                        <>
                                            <input 
                                                type="text" 
                                                autoFocus
                                                className="flex-1 bg-secondary p-2 rounded border border-primary text-white focus:outline-none"
                                                value={groupName}
                                                onChange={(e) => setGroupName(e.target.value)}
                                                disabled={loading}
                                            />
                                            <button onClick={handleSaveName} disabled={loading} className="p-2 bg-green-600 hover:bg-green-500 rounded text-white"><Check size={18} /></button>
                                            <button onClick={() => {setNameEditing(false); setGroupName(group.name)}} disabled={loading} className="p-2 bg-gray-600 hover:bg-gray-500 rounded text-white"><X size={18} /></button>
                                        </>
                                    ) : (
                                        <>
                                            <span className="flex-1 text-lg font-bold text-white max-w-[200px] truncate">{group.name}</span>
                                            {amIAdmin && (
                                                <button onClick={() => setNameEditing(true)} className="p-2 bg-gray-700 hover:bg-gray-600 rounded text-gray-300 transition"><Edit2 size={16} /></button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Lista de Miembros */}
                    <div>
                        <label className="text-xs font-bold text-gray-400 mb-2 block uppercase">Miembros ({group.members.length})</label>
                        <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                            {group.members.map(member => {
                                const isMe = member.username === auth.username;
                                
                                // Permisos lógicos de renderizado
                                const canKick = amIAdmin && !member.isOwner && (!member.isAdmin || amIOwner) && !isMe;
                                const canPromote = amIAdmin && !member.isAdmin;

                                return (
                                    <div key={member.id} className="bg-gray-800/50 rounded-lg p-2.5 flex items-center justify-between border border-gray-700/50">
                                        <div className="flex items-center gap-3">
                                            <img src={member.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${member.username}`} alt="avatar" className="w-8 h-8 rounded-full" />
                                            <div className="flex flex-col">
                                                <span className="text-sm font-semibold flex items-center gap-2">
                                                    {member.username} {isMe && <span className="text-xs font-normal text-gray-500">(Tú)</span>}
                                                </span>
                                                <div className="flex gap-1 mt-0.5">
                                                    {member.isOwner && <span className="text-[10px] bg-yellow-500/20 text-yellow-500 px-1.5 py-0.5 rounded font-bold">PROPIETARIO</span>}
                                                    {member.isAdmin && !member.isOwner && <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded font-bold">ADMIN</span>}
                                                    {!member.isAdmin && <span className="text-[10px] text-gray-500">Miembro</span>}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex gap-1">
                                            {canPromote && (
                                                <button onClick={() => promptPromote(member.id)} disabled={loading} title="Hacer Administrador" className="p-1.5 text-primary hover:bg-primary/20 rounded transition disabled:opacity-50">
                                                    <Shield size={16} />
                                                </button>
                                            )}
                                            {canKick && (
                                                <button onClick={() => promptKick(member.id)} disabled={loading} title="Expulsar" className="p-1.5 text-red-400 hover:bg-red-500/20 rounded transition disabled:opacity-50">
                                                    <UserMinus size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Invitar nuevos miembros */}
                    {amIAdmin && (
                        <InviteMemberSection groupId={group.id} existingMembers={group.members} onInvited={() => setError(null)} onError={setError} />
                    )}

                    <div className="pt-2 border-t border-gray-700/50 mt-2 flex justify-between gap-2">
                        {!amIOwner ? (
                            <button type="button" onClick={() => promptKick(auth.userId, true)} disabled={loading} className="flex gap-2 px-3 py-2 bg-red-900/50 hover:bg-red-900 text-red-200 rounded text-sm font-bold transition items-center">
                                <LogOut size={16} /> Salir del grupo
                            </button>
                        ) : (
                            <button type="button" onClick={promptDeleteGroup} disabled={loading} className="flex gap-2 px-3 py-2 bg-red-600 hover:bg-red-500 text-white shadow-xl shadow-red-900/20 rounded text-sm font-bold transition items-center">
                                <Trash size={16} /> Eliminar Grupo
                            </button>
                        )}
                        <button type="button" onClick={onClose} className="px-5 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm text-white font-bold transition">
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
            
            {/* Overlay Custom Confirm Dialog */}
            {confirmDialog && (
                <ConfirmModal 
                    title={confirmDialog.title}
                    message={confirmDialog.message}
                    isDestructive={confirmDialog.isDestructive}
                    confirmText={confirmDialog.confirmText}
                    onConfirm={confirmDialog.onConfirm}
                    onClose={() => setConfirmDialog(null)}
                />
            )}
        </div>
    );
};

export default GroupSettingsModal;
