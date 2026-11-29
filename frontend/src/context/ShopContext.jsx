import { createContext, useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export const ShopContext = createContext();

const PROFILE_CACHE_KEY = "easybuy_user_profile_cache";

const readCachedProfile = (activeToken) => {
    if (!activeToken) return null;
    try {
        const raw = sessionStorage.getItem(PROFILE_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed.token === activeToken && parsed.profile) {
            return parsed.profile;
        }
    } catch {
        // ignore storage errors
    }
    return null;
};

const writeCachedProfile = (activeToken, profile) => {
    if (!activeToken || !profile) return;
    try {
        sessionStorage.setItem(
            PROFILE_CACHE_KEY,
            JSON.stringify({ token: activeToken, profile })
        );
    } catch {
        // ignore storage errors
    }
};

const clearCachedProfile = () => {
    try {
        sessionStorage.removeItem(PROFILE_CACHE_KEY);
    } catch {
        // ignore storage errors
    }
};

const ShopContextProvider = (props) => {
    const currency = "$";
    const delivery_fee = 10;
    const rawBackendUrl = import.meta.env.VITE_BACKEND_URL;
    const backendUrl = rawBackendUrl ? rawBackendUrl.replace(/\/+$/, "") : "";

    const [search, setSearch] = useState("");
    const [showSearch, setShowSearch] = useState(false);
    const [cartItems, setCartItems] = useState({});
    const [products, setProducts] = useState([]);
    const [token, setToken] = useState(() => localStorage.getItem("token") || "");
    const [userProfile, setUserProfile] = useState(() =>
        readCachedProfile(localStorage.getItem("token") || "")
    );

    const navigate = useNavigate();

    const addToCart = async (itemId, size) => {
        if (!size) {
            toast.error("Select Product Size");
            return;
        }

        const cartData = structuredClone(cartItems);
        if (!cartData[itemId]) {
            cartData[itemId] = {};
        }
        cartData[itemId][size] = (cartData[itemId][size] || 0) + 1;
        setCartItems(cartData);

        if (token && backendUrl) {
            try {
                await axios.post(
                    `${backendUrl}/api/cart/add`,
                    { itemId, size },
                    { headers: { token } }
                );
            } catch (error) {
                console.error(error);
                toast.error(error.response?.data?.message || error.message);
            }
        }
    };

    const getCartCount = () => {
        let totalCount = 0;
        for (const itemId in cartItems) {
            for (const size in cartItems[itemId]) {
                const qty = cartItems[itemId][size];
                if (qty > 0) {
                    totalCount += qty;
                }
            }
        }
        return totalCount;
    };

    const updateQuantity = async (itemId, size, quantity) => {
        const cartData = structuredClone(cartItems);
        if (!cartData[itemId]) {
            cartData[itemId] = {};
        }
        cartData[itemId][size] = quantity;
        setCartItems(cartData);

        if (token && backendUrl) {
            try {
                await axios.post(
                    `${backendUrl}/api/cart/update`,
                    { itemId, size, quantity },
                    { headers: { token } }
                );
            } catch (error) {
                console.error(error);
                toast.error(error.response?.data?.message || error.message);
            }
        }
    };

    const getCartAmount = () => {
        let totalAmount = 0;
        for (const itemId in cartItems) {
            const itemInfo = products.find((product) => product._id === itemId);
            if (!itemInfo) continue;

            for (const size in cartItems[itemId]) {
                const qty = cartItems[itemId][size];
                if (qty > 0) {
                    totalAmount += Number(itemInfo.price) * qty;
                }
            }
        }
        return totalAmount;
    };

    const getProductsData = useCallback(async () => {
        if (!backendUrl) return;

        try {
            const response = await axios.get(`${backendUrl}/api/product/list`);
            if (response.data.success) {
                setProducts(response.data.products || []);
            } else {
                toast.error(response.data.message);
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        }
    }, [backendUrl]);

    const getUserCart = useCallback(
        async (userToken) => {
            if (!backendUrl || !userToken) return;

            try {
                const response = await axios.post(
                    `${backendUrl}/api/cart/get`,
                    {},
                    { headers: { token: userToken } }
                );
                if (response.data.success) {
                    setCartItems(response.data.cartData || {});
                }
            } catch (error) {
                console.error(error);
                toast.error(error.response?.data?.message || error.message);
            }
        },
        [backendUrl]
    );

    const fetchUserProfile = useCallback(
        async (userToken) => {
            if (!backendUrl || !userToken) return;

            try {
                const response = await axios.get(`${backendUrl}/api/user/profile`, {
                    headers: { token: userToken }
                });
                const profile =
                    response.data?.user || response.data?.profile || response.data?.data;

                if (response.data?.success && profile) {
                    setUserProfile(profile);
                    writeCachedProfile(userToken, profile);
                }
            } catch {
                // keep cached profile if background fetch fails
            }
        },
        [backendUrl]
    );

    useEffect(() => {
        getProductsData();
    }, [getProductsData]);

    useEffect(() => {
        if (token) {
            localStorage.setItem("token", token);
            const cached = readCachedProfile(token);
            if (cached) {
                setUserProfile(cached);
            }
            getUserCart(token);
            fetchUserProfile(token);
        } else {
            localStorage.removeItem("token");
            clearCachedProfile();
            setUserProfile(null);
            setCartItems({});
        }
    }, [token, getUserCart, fetchUserProfile]);

    const value = {
        products,
        currency,
        delivery_fee,
        search,
        setSearch,
        showSearch,
        setShowSearch,
        cartItems,
        addToCart,
        setCartItems,
        getCartCount,
        updateQuantity,
        getCartAmount,
        navigate,
        backendUrl,
        setToken,
        token,
        userProfile,
        setUserProfile
    };

    return (
        <ShopContext.Provider value={value}>
            {props.children}
        </ShopContext.Provider>
    );
};

export default ShopContextProvider;