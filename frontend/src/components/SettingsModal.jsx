import React, { useState } from 'react';
import { X, Save, Palette, Image as ImageIcon, FileText } from 'lucide-react';
import api from '../api';

const SettingsModal = ({ auth, setAuth, onClose }) => {
    const [formData, setFormData] = useState({
        avatarUrl: auth.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${auth.username}`,
        bio: auth.bio || "",
        theme: auth.theme || "dark"
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            await api.put('/users/profile', formData);
            
            // Save local and global config
            sessionStorage.setItem('damchat_theme', formData.theme);
            if (formData.theme === 'light') {
                document.documentElement.classList.add('light');
            } else {
                document.documentElement.classList.remove('light');
            }

            setAuth({ ...auth, ...formData });
            onClose();
        } catch (err) {
            console.error(err);
            setError("No se pudo guardar el perfil.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-secondary w-[500px] rounded-lg shadow-xl overflow-hidden flex flex-col text-gray-200">
                <div className="flex justify-between items-center p-4 border-b border-gray-700/50">
                    <h2 className="text-xl font-bold font-sans">Ajustes de Usuario</h2>
                    <button onClick={onClose} className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition"><X size={20}/></button>
                </div>
                
                <form onSubmit={handleSave} className="p-6 flex flex-col gap-5">
                    {error && <div className="p-3 text-sm text-red-400 bg-red-900/30 rounded border border-red-800/50">{error}</div>}
                    
                    {/* Header Avatar Preview */}
                    <div className="flex items-center gap-4 bg-tertiary p-4 rounded-md">
                        <img src={formData.avatarUrl} alt="Avatar" className="w-16 h-16 rounded-full bg-black/20" />
                        <div>
                            <h3 className="font-bold text-lg text-white">{auth.username}</h3>
                            <p className="text-sm text-gray-400">ID de usuario: {auth.userId}</p>
                        </div>
                    </div>

                    <div>
                        <label className="flex items-center text-xs font-bold text-gray-400 uppercase mb-2"><ImageIcon size={14} className="mr-1"/> URL de tu Avatar</label>
                        <input 
                            type="text" 
                            className="w-full bg-tertiary p-2.5 rounded text-white focus:outline-none focus:ring-1 focus:ring-primary border border-gray-700"
                            value={formData.avatarUrl}
                            onChange={(e) => setFormData({...formData, avatarUrl: e.target.value})}
                            placeholder="https://imgur.com/foto.png"
                        />
                    </div>

                    <div>
                        <label className="flex items-center text-xs font-bold text-gray-400 uppercase mb-2"><FileText size={14} className="mr-1"/> Biografía Corta</label>
                        <textarea 
                            className="w-full bg-tertiary p-2.5 rounded text-white focus:outline-none focus:ring-1 focus:ring-primary border border-gray-700 resize-none h-20"
                            value={formData.bio}
                            onChange={(e) => setFormData({...formData, bio: e.target.value})}
                            placeholder="Desarrollador Java, amante del café..."
                        />
                    </div>

                    <div>
                        <label className="flex items-center text-xs font-bold text-gray-400 uppercase mb-2"><Palette size={14} className="mr-1"/> Tema de la Interfaz</label>
                        <div className="flex bg-tertiary rounded p-1 border border-gray-700">
                            <button type="button" onClick={() => setFormData({...formData, theme: 'dark'})} className={`flex-1 p-2 rounded text-sm transition-all ${formData.theme === 'dark' ? 'bg-primary text-white font-bold' : 'text-gray-400 hover:bg-gray-700'}`}>
                                Modo Oscuro
                            </button>
                            <button type="button" onClick={() => setFormData({...formData, theme: 'light'})} className={`flex-1 p-2 rounded text-sm transition-all ${formData.theme === 'light' ? 'bg-[#f0f0f0] text-gray-800 font-bold' : 'text-gray-400 hover:bg-gray-700'}`}>
                                Modo Claro
                            </button>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-gray-700/50 mt-2 flex justify-end gap-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium hover:underline text-gray-300">Cancelar</button>
                        <button type="submit" disabled={saving} className="flex px-4 py-2 bg-primary hover:bg-indigo-500 rounded text-sm text-white font-bold transition items-center">
                            {saving ? 'Guardando...' : <><Save size={16} className="mr-1.5"/> Guardar Cambios</>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SettingsModal;
