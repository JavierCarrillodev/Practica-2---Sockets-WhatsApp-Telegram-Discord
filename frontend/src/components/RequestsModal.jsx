import React from 'react';
import { X, Inbox, Check, Slash, Users, UserIcon } from 'lucide-react';

const RequestsModal = ({ requests = [], groupRequests = [], onClose, onSelect, onGroupSelect }) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-secondary w-[450px] max-h-[80vh] rounded-lg shadow-xl overflow-hidden flex flex-col text-gray-200">
                <div className="flex justify-between items-center p-4 border-b border-gray-700/50">
                    <h2 className="text-xl font-bold font-sans flex items-center gap-2">
                        <Inbox size={22}/> Bandeja de Solicitudes
                    </h2>
                    <button onClick={onClose} className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-md transition-colors cursor-pointer" title="Cerrar"><X size={20}/></button>
                </div>
                
                <div className="p-6 flex flex-col gap-4 overflow-y-auto flex-1">
                    {requests.length === 0 && groupRequests.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-10 opacity-50">
                            <Inbox size={50} className="mb-4" />
                            <p>No tienes ninguna solicitud pendiente.</p>
                        </div>
                    ) : null}

                    {requests.length > 0 && (
                        <>
                            <p className="text-sm text-gray-400 mt-2 font-bold uppercase"><UserIcon size={14} className="inline mr-1"/> Mensajes Directos</p>
                            {requests.map((req) => (
                                <div key={req.requestId} className="bg-tertiary rounded-lg border flex flex-col overflow-hidden shadow-sm" style={{ borderColor: 'var(--border-color)', color: 'var(--color-text-main)' }}>
                                    <div className="p-4 flex items-center gap-4">
                                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${req.senderName}`} className="w-12 h-12 rounded-full" />
                                        <div className="flex-1">
                                            <h4 className="font-bold text-md text-white">{req.senderName}</h4>
                                            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>quiere conectar contigo</p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => onSelect(req.requestId, req.senderName, true)} className="w-10 h-10 rounded-full bg-success/20 hover:bg-success hover:text-white text-success flex items-center justify-center transition-all cursor-pointer"><Check size={20} /></button>
                                            <button onClick={() => onSelect(req.requestId, req.senderName, false)} className="w-10 h-10 rounded-full bg-red-500/20 hover:bg-red-500 hover:text-white text-red-500 flex items-center justify-center transition-all cursor-pointer"><Slash size={18} /></button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </>
                    )}

                    {groupRequests.length > 0 && (
                        <>
                            <p className="text-sm text-gray-400 mt-6 font-bold uppercase"><Users size={14} className="inline mr-1"/> Invitaciones a Grupos</p>
                            {groupRequests.map((req) => (
                                <div key={req.invitationId} className="bg-tertiary rounded-lg border flex flex-col overflow-hidden shadow-sm" style={{ borderColor: 'var(--border-color)', color: 'var(--color-text-main)' }}>
                                    <div className="p-4 flex items-center gap-4">
                                        <div className="w-12 h-12 bg-primary/20 rounded-lg flex items-center justify-center text-primary">
                                            <Users size={24} />
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="font-bold text-md text-white">{req.groupName}</h4>
                                            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Te ha invitado <strong className="text-white">{req.senderName}</strong></p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => onGroupSelect(req.invitationId, true)} className="w-10 h-10 rounded-full bg-success/20 hover:bg-success hover:text-white text-success flex items-center justify-center transition-all cursor-pointer"><Check size={20} /></button>
                                            <button onClick={() => onGroupSelect(req.invitationId, false)} className="w-10 h-10 rounded-full bg-red-500/20 hover:bg-red-500 hover:text-white text-red-500 flex items-center justify-center transition-all cursor-pointer"><Slash size={18} /></button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RequestsModal;
