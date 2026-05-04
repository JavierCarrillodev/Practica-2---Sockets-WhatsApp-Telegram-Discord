import React, { useState } from 'react';
import api from '../api';

const Login = ({ setAuth }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({ username: '', password: '', email: '' });
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        try {
            const url = isLogin ? '/auth/login' : '/auth/register';
            const { data } = await api.post(url, formData);
            sessionStorage.setItem('damchat_token', data.token);
            sessionStorage.setItem('damchat_username', data.username);
            sessionStorage.setItem('damchat_userId', data.userId); 
            sessionStorage.setItem('damchat_theme', data.theme || 'dark');
            setAuth({ 
                token: data.token, 
                userId: data.userId, 
                username: data.username, 
                avatarUrl: data.avatarUrl,
                bio: data.bio,
                theme: data.theme || 'dark'
            });
        } catch (err) {
            setError(err.response?.data || "Ha ocurrido un error en la autenticación");
        }
    };

    return (
        <div className="flex h-screen w-full items-center justify-center bg-gray-900 bg-[url('https://cdn.pixabay.com/photo/2021/05/20/12/35/discord-6268884_1280.jpg')] bg-cover bg-center">
            <div className="w-[450px] p-8 bg-secondary rounded-lg shadow-2xl text-white">
                <h1 className="text-3xl font-bold mb-2 text-center">
                    {isLogin ? '¡Hola de nuevo!' : 'Crea una cuenta'}
                </h1>
                <p className="text-gray-400 text-center mb-6">
                    {isLogin ? 'Nos alegra verte por aquí.' : 'Únete a DAMChat.'}
                </p>

                {error && <div className="p-3 mb-4 text-sm text-red-400 bg-red-900/30 rounded">{error}</div>}

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {!isLogin && (
                        <div>
                            <label className="block text-xs font-bold text-gray-300 uppercase mb-1">Correo Electrónico *</label>
                            <input 
                                type="email" required
                                className="w-full bg-tertiary p-3 rounded text-white focus:outline-none focus:ring-1 focus:ring-primary"
                                onChange={e => setFormData({...formData, email: e.target.value})}
                            />
                        </div>
                    )}
                    <div>
                        <label className="block text-xs font-bold text-gray-300 uppercase mb-1">Usuario *</label>
                        <input 
                            type="text" required
                            className="w-full bg-tertiary p-3 rounded text-white focus:outline-none focus:ring-1 focus:ring-primary"
                            onChange={e => setFormData({...formData, username: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-300 uppercase mb-1">Contraseña *</label>
                        <input 
                            type="password" required
                            className="w-full bg-tertiary p-3 rounded text-white focus:outline-none focus:ring-1 focus:ring-primary"
                            onChange={e => setFormData({...formData, password: e.target.value})}
                        />
                        {isLogin && <a href="#" className="text-sm text-primary hover:underline mt-2 inline-block">¿Has olvidado tu contraseña?</a>}
                    </div>

                    <button type="submit" className="w-full bg-primary hover:bg-indigo-600 transition p-3 rounded font-bold mt-2">
                        {isLogin ? 'Iniciar Sesión' : 'Continuar'}
                    </button>
                    
                    <div className="text-sm text-gray-400 mt-2">
                        {isLogin ? "¿Necesitas una cuenta? " : "¿Ya tienes una cuenta? "}
                        <button type="button" onClick={() => setIsLogin(!isLogin)} className="text-primary hover:underline">
                            {isLogin ? 'Registrarse' : 'Inicia Sesión'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default Login;
