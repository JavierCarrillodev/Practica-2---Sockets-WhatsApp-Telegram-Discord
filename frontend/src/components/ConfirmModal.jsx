import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

const ConfirmModal = ({ title, message, onConfirm, onClose, isDestructive = true, confirmText = "Confirmar" }) => {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-secondary w-[400px] rounded-xl shadow-2xl overflow-hidden flex flex-col text-gray-200 border border-gray-700/50 animate-in zoom-in-95 duration-200">
                <div className="flex flex-col items-center p-6 text-center">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${isDestructive ? 'bg-red-500/20 text-red-500' : 'bg-primary/20 text-primary'}`}>
                        {isDestructive ? <Trash2 size={32} /> : <AlertTriangle size={32} />}
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">{title}</h2>
                    <p className="text-gray-400 text-sm leading-relaxed">{message}</p>
                </div>
                
                <div className="flex border-t border-gray-700/50 bg-tertiary">
                    <button 
                        onClick={onClose} 
                        className="flex-1 py-4 font-semibold text-gray-400 hover:text-white hover:bg-gray-700/50 transition border-r border-gray-700/50"
                    >
                        Cancelar
                    </button>
                    <button 
                        onClick={() => {
                            onConfirm();
                            onClose();
                        }} 
                        className={`flex-1 py-4 font-bold transition ${isDestructive ? 'text-red-400 hover:bg-red-500/10 hover:text-red-300' : 'text-primary hover:bg-primary/10 hover:text-indigo-300'}`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
