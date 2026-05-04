import React, { useState } from 'react';
import { X, Search, User as UserIcon } from 'lucide-react';
import api from '../api';

const NewChatModal = ({ auth, onClose, onChatCreated }) => {
    const [searchCode, setSearchCode] = useState("");
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSearch = async (e) => {
        e.preventDefault();
        setError(null);
        if (!searchCode.trim()) return;

        const cleanedSearch = searchCode.trim().replace(/^#/, '');
        
        // Validar que no se busque a sí mismo
        if (cleanedSearch === String(auth.userId) || cleanedSearch.toLowerCase() === auth.username.toLowerCase()) {
            setError("No puedes iniciar un chat contigo mismo.");
            return;
        }

        setLoading(true);
        try {
            // Intentar buscar por ID si es un número, si no por username
            let url = `/users/search/${cleanedSearch}`;
            if (!isNaN(cleanedSearch)) {
                url = `/users/search/id/${cleanedSearch}`;
            }

            const { data } = await api.get(url);
            
            // Usuario encontrado, enviar solicitud de chat
            await api.post(`/chat-requests/send/${data.id}`);
            
            onChatCreated({ success: true, message: `Solicitud enviada a ${data.username}!` });
            setTimeout(() => onClose(), 2000);

        } catch (err) {
            const errorMsg = err.response?.data || "";
            if (typeof errorMsg === 'string' && (errorMsg.includes("Ya has enviado") || errorMsg.includes("Ya tienes un chat abierto"))) {
                onChatCreated({ success: true, message: errorMsg });
                setTimeout(() => onClose(), 1500);
            } else {
                setError(typeof errorMsg === 'string' && errorMsg ? errorMsg : `No se ha encontrado a ningún usuario con el identificador "${cleanedSearch}". Asegúrate de que existe.`);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-secondary w-[400px] rounded-lg shadow-xl overflow-hidden flex flex-col text-gray-200">
                <div className="flex justify-between items-center p-4 border-b border-gray-700/50">
                    <h2 className="text-xl font-bold font-sans">Iniciar Conversación</h2>
                    <button onClick={onClose} className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition"><X size={20}/></button>
                </div>
                
                <form onSubmit={handleSearch} className="p-6 flex flex-col gap-4">
                    <p className="text-sm text-gray-400">
                        Introduce el <strong className="text-gray-200">código numérico (ID)</strong> o el nombre de usuario de tu compañero para abrir un chat seguro.
                    </p>

                    {error && <div className="p-3 text-sm text-red-400 bg-red-900/30 rounded border border-red-800/50">{error}</div>}

                    <div className="flex items-center bg-tertiary rounded border border-gray-700 px-3">
                        <Search size={18} className="text-gray-400" />
                        <input 
                            type="text" 
                            autoFocus
                            className="w-full bg-transparent p-3 text-white focus:outline-none"
                            value={searchCode}
                            onChange={(e) => setSearchCode(e.target.value)}
                            placeholder="Ej. 2 o marco_polo"
                        />
                    </div>

                    <div className="pt-2 border-t border-gray-700/50 mt-2 flex justify-end gap-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium hover:underline text-gray-300">Cancelar</button>
                        <button type="submit" disabled={loading} className="flex px-4 py-2 bg-primary hover:bg-indigo-500 rounded text-sm text-white font-bold transition items-center disabled:opacity-50">
                            {loading ? 'Enviando...' : 'Enviar Solicitud'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default NewChatModal;
