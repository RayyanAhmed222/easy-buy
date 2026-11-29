import React, { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'
import { toast } from 'react-toastify'
import { User, Mail, ShieldCheck, ArrowLeft, CheckCircle2 } from 'lucide-react'

const Profile = () => {
    const { token, navigate } = useContext(ShopContext)
    const backendUrl = import.meta.env.VITE_BACKEND_URL

    const [loading, setLoading] = useState(true)
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [avatar, setAvatar] = useState('')
    const [imgError, setImgError] = useState(false)

    const getProfile = async () => {
        try {
            setLoading(true)
            const response = await axios.get(`${backendUrl}/api/user/profile`, {
                headers: { token }
            })

            if (response.data.success) {
                setName(response.data.user.name || '')
                setEmail(response.data.user.email || '')
                setAvatar(response.data.user.avatar || '')
                setImgError(false)
            } else {
                toast.error(response.data.message)
            }
        } catch (error) {
            console.log(error)
            toast.error(error.response?.data?.message || error.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (!token) {
            navigate('/login')
            return
        }
        getProfile()
    }, [token])

    if (!token) return null

    if (loading) {
        return (
            <div className="min-h-[65vh] flex items-center justify-center">
                <div className="text-center">
                    <div className="w-10 h-10 border-2 border-gray-200 border-t-black rounded-full animate-spin mx-auto" />
                    <p className="text-sm text-gray-500 mt-4">Loading your profile...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="pt-6 sm:pt-10 pb-20">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs text-gray-400 mb-8">
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="flex items-center gap-2 hover:text-black transition"
                >
                    <ArrowLeft size={14} />
                    Back to Home
                </button>
                <span>/</span>
                <span className="text-gray-700">My Profile</span>
            </div>

            {/* Profile Hero */}
            <div className="bg-[#f5f5f2] rounded-2xl p-6 sm:p-8 lg:p-10 mb-8">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    {avatar && !imgError ? (
                        <img
                            src={avatar}
                            alt={name || 'User avatar'}
                            referrerPolicy="no-referrer"
                            onError={() => setImgError(true)}
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover flex-shrink-0 border border-gray-200 bg-white"
                        />
                    ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-2xl sm:text-3xl font-medium">
                            {name?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                    )}

                    <div>
                        <p className="text-[10px] uppercase tracking-[0.25em] text-gray-400">
                            EASYBUY / ACCOUNT
                        </p>
                        <h1 className="text-2xl sm:text-3xl font-medium text-gray-900 mt-2">
                            Welcome, {name || 'User'}
                        </h1>
                        <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
                            <Mail size={14} />
                            <span>{email}</span>
                        </div>
                    </div>

                    <div className="sm:ml-auto flex items-center gap-2 bg-white px-4 py-2.5 rounded-full text-xs text-gray-700 w-fit">
                        <CheckCircle2 size={15} className="text-green-600" />
                        Account Active
                    </div>
                </div>
            </div>

            {/* Main Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8 lg:gap-12 items-start">
                {/* Read-Only Account Details */}
                <div className="border border-gray-200 rounded-2xl p-6 sm:p-8">
                    <div className="mb-8">
                        <p className="text-[10px] uppercase tracking-[0.22em] text-gray-400">
                            Personal Information
                        </p>
                        <h2 className="text-xl sm:text-2xl font-medium mt-2">
                            Account Details
                        </h2>
                        <p className="text-sm text-gray-500 mt-2">
                            Your name and email address are view-only on this page.
                        </p>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-2">
                                Full Name
                            </label>
                            <div className="relative">
                                <User
                                    size={17}
                                    strokeWidth={1.7}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                                />
                                <input
                                    type="text"
                                    value={name}
                                    readOnly
                                    disabled
                                    aria-readonly="true"
                                    className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3.5 text-sm text-gray-700 bg-gray-50 cursor-not-allowed outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-2">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail
                                    size={17}
                                    strokeWidth={1.7}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                                />
                                <input
                                    type="email"
                                    value={email}
                                    readOnly
                                    disabled
                                    aria-readonly="true"
                                    className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3.5 text-sm text-gray-700 bg-gray-50 cursor-not-allowed outline-none"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Side Information */}
                <div className="space-y-4">
                    <div className="rounded-2xl bg-[#f5f5f2] p-6">
                        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center">
                            <ShieldCheck size={21} strokeWidth={1.5} />
                        </div>
                        <h3 className="text-base font-medium mt-5">Your Account</h3>
                        <p className="text-xs text-gray-500 leading-5 mt-2">
                            Your personal information is protected and used only to provide you with a better EASYBUY shopping experience.
                        </p>
                    </div>

                    <div className="border border-gray-200 rounded-2xl p-6">
                        <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400">
                            Quick Access
                        </p>
                        <div className="mt-4 space-y-1">
                            <button
                                type="button"
                                onClick={() => navigate('/orders')}
                                className="w-full flex items-center justify-between py-3 text-sm text-gray-600 hover:text-black transition"
                            >
                                <span>My Orders</span>
                                <ArrowLeft size={15} className="rotate-180" />
                            </button>
                            <div className="h-px bg-gray-100" />
                            <button
                                type="button"
                                onClick={() => navigate('/cart')}
                                className="w-full flex items-center justify-between py-3 text-sm text-gray-600 hover:text-black transition"
                            >
                                <span>Shopping Cart</span>
                                <ArrowLeft size={15} className="rotate-180" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Profile
