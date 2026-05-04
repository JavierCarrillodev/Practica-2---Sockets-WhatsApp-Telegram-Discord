import React, { useState } from 'react';
import { X, Search, Users, UserPlus } from 'lucide-react';
import api from '../api';

const NewGroupModal = ({ auth, onClose, onGroupCreated }) => {
    const [groupName, setGroupName] = useState("");
    const [searchCode, setSearchCode] = useState("");
    const [selectedMembers, setSelectedMembers] = useState([]); // List of users
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSearch = async (e) => {
        e.preventDefault();
        setError(null);
        if (!searchCode.trim()) return;

        const cleanedSearch = searchCode.trim().replace(/^#/, '');

        if (cleanedSearch === String(auth.userId) || cleanedSearch.toLowerCase() === auth.username.toLowerCase()) {
            setError("No puedes añadirte a ti mismo, ya eres el creador del grupo.");
            return;
        }

        try {
            let url = `/users/search/${cleanedSearch}`;
            if (!isNaN(cleanedSearch)) {
                url = `/users/search/id/${cleanedSearch}`;
            }

            const { data } = await api.get(url);
            
            if (selectedMembers.find(m => m.id === data.id)) {
                setError("Este usuario ya está en la lista de invitados.");
                return;
            }

            setSelectedMembers([...selectedMembers, data]);
            setSearchCode("");

        } catch (err) {
            setError(`No se ha encontrado a ningún usuario con el ID o Nombre "${cleanedSearch}".`);
        }
    };

    const handleCreateGroup = async () => {
        if (!groupName.trim()) {
            setError("Debes ponerle un nombre al grupo.");
            return;
        }

        setLoading(true);
        try {
            const memberIds = selectedMembers.map(m => m.id);
            const { data } = await api.post('/groups/create', { name: groupName, memberIds });
            onGroupCreated({ success: true, message: `El grupo '${data.name}' ha sido creado con éxito.`, group: data });
            onClose();
        } catch (err) {
            setError(err.response?.data || "Ha ocurrido un error al crear el grupo.");
        } finally {
            setLoading(false);
        }
    };

    const removeMember = (id) => {
        setSelectedMembers(selectedMembers.filter(m => m.id !== id));
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-secondary w-[400px] rounded-lg shadow-xl overflow-hidden flex flex-col text-gray-200">
                <div className="flex justify-between items-center p-4 border-b border-gray-700/50">
                    <div className="flex items-center gap-2">
                        <Users size={20} className="text-primary" />
                        <h2 className="text-xl font-bold font-sans">Crear Nuevo Grupo</h2>
                    </div>
                    <button onClick={onClose} className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition"><X size={20}/></button>
                </div>
                
                <div className="p-6 flex flex-col gap-4">
                    {/* Nombre del Grupo */}
                    <div>
                        <label className="text-sm font-bold text-gray-400 mb-1 block uppercase">Nombre del Grupo</label>
                        <input 
                            type="text" 
                            autoFocus
                            className="w-full bg-tertiary p-3 rounded border border-gray-700 text-white focus:outline-none focus:border-primary"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                            placeholder="Ej. Los Vengadores"
                        />
                    </div>

                    {error && <div className="p-3 text-sm text-red-400 bg-red-900/30 rounded border border-red-800/50">{error}</div>}

                    {/* Añadir Amigos */}
                    <div>
                        <label className="text-sm font-bold text-gray-400 mb-1 flex items-center gap-1 uppercase"><UserPlus size={14}/> Añadir Miembros</label>
                        <form onSubmit={handleSearch} className="flex items-center bg-tertiary rounded border border-gray-700 px-3">
                            <Search size={18} className="text-gray-400" />
                            <input 
                                type="text" 
                                className="w-full bg-transparent p-3 text-white focus:outline-none"
                                value={searchCode}
                                onChange={(e) => setSearchCode(e.target.value)}
                                placeholder="Añadir por ID o Nombre..."
                            />
                        </form>
                    </div>

                    {/* Lista de Seleccionados */}
                    {selectedMembers.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                            {selectedMembers.map(member => (
                                <div key={member.id} className="bg-gray-700/50 border border-gray-600 rounded-full px-3 py-1 flex items-center gap-2 text-sm">
                                    <img src={member.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${member.username}`} alt="avatar" className="w-5 h-5 rounded-full" />
                                    <span>{member.username}</span>
                                    <button onClick={() => removeMember(member.id)} className="text-red-400 hover:text-red-300"><X size={14} /></button>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="pt-2 border-t border-gray-700/50 mt-4 flex justify-end gap-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium hover:underline text-gray-300">Cancelar</button>
                        <button type="button" onClick={handleCreateGroup} disabled={loading || !groupName.trim()} className="flex gap-2 px-4 py-2 bg-primary hover:bg-indigo-500 rounded text-sm text-white font-bold transition items-center disabled:opacity-50">
                            {loading ? 'Creando...' : 'Crear Grupo'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NewGroupModal;
