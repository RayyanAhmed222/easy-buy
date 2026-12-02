import React, { useContext, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SlidersHorizontal, ChevronDown, ArrowRight, X } from 'lucide-react'
import { ShopContext } from '../context/ShopContext'
import ProductItem from '../components/ProductItem'
import categoryOptions from '../config/categoryOptions.js'

const BATCH_SIZE = 20

const Kids = () => {
    const { products } = useContext(ShopContext)
    const navigate = useNavigate()
    const { gender, subCategory, subSubCategory } = useParams()

    const [sortType, setSortType] = useState('relavent')
    const [filterProducts, setFilterProducts] = useState([])
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE)
    const [mobileFilterOpen, setMobileFilterOpen] = useState(false)
    const loadMoreRef = useRef(null)

    const selectedGender = gender
        ? gender.charAt(0).toUpperCase() + gender.slice(1).toLowerCase()
        : null
    const selectedSubCategory = subCategory
        ? Object.keys(categoryOptions.Kids?.[selectedGender] || {}).find(
            (item) => item.toLowerCase().replace(/\s+/g, '-') === subCategory.toLowerCase()
        )
        : null
    const subSubCategories = categoryOptions.Kids?.[selectedGender]?.[selectedSubCategory] || []
    const selectedSubSubCategory = subSubCategory
        ? subSubCategories.find(
            (item) => item.toLowerCase().replace(/\s+/g, '-') === subSubCategory.toLowerCase()
        )
        : null

    const getFilteredProducts = () => products.filter((item) => {
        if (item.category !== 'Kids') return false
        if (!gender) return true
        if (gender && !subCategory) return item.gender?.toLowerCase() === gender.toLowerCase()
        if (gender && subCategory && !subSubCategory) {
            return (
                item.gender?.toLowerCase() === gender.toLowerCase() &&
                item.subCategory?.toLowerCase() === selectedSubCategory?.toLowerCase()
            )
        }
        return (
            item.gender?.toLowerCase() === gender.toLowerCase() &&
            item.subCategory?.toLowerCase() === selectedSubCategory?.toLowerCase() &&
            item.subSubCategory?.toLowerCase() === selectedSubSubCategory?.toLowerCase()
        )
    })

    useEffect(() => {
        const sorted = [...getFilteredProducts()]
        if (sortType === 'low-high') sorted.sort((a, b) => Number(a.price) - Number(b.price))
        if (sortType === 'high-low') sorted.sort((a, b) => Number(b.price) - Number(a.price))
        setFilterProducts(sorted)
        setVisibleCount(BATCH_SIZE)
    }, [products, gender, subCategory, subSubCategory, selectedSubCategory, selectedSubSubCategory, sortType])

    const hasMore = visibleCount < filterProducts.length
    const visibleProducts = filterProducts.slice(0, visibleCount)

    useEffect(() => {
        const target = loadMoreRef.current
        if (!target || !hasMore) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, filterProducts.length))
                }
            },
            { rootMargin: '250px' }
        )
        observer.observe(target)
        return () => observer.disconnect()
    }, [hasMore, filterProducts.length])

    const pageTitle = !gender
        ? 'Juniors Collection'
        : selectedSubSubCategory
            ? selectedSubSubCategory
            : selectedSubCategory
                ? `${selectedGender} ${selectedSubCategory}`
                : `${selectedGender}'s Collection`

    const pageDescription = selectedSubSubCategory
        ? `Explore our ${selectedSubSubCategory} styles for juniors.`
        : selectedSubCategory
            ? `Discover fun, comfortable ${selectedSubCategory.toLowerCase()} styles made for everyday adventures.`
            : gender
                ? `Explore stylish ${selectedGender?.toLowerCase()}'s fashion designed for comfort, confidence and everyday moments.`
                : 'Discover playful, comfortable and stylish essentials made for every young personality.'

    return (
        <div className="pt-6 sm:pt-10 pb-16">
            <div className="relative overflow-hidden rounded-[2rem] bg-[#f5f5f2] mb-10 sm:mb-12">
                <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/70 blur-3xl" />
                <div className="absolute -bottom-28 -left-20 w-72 h-72 rounded-full bg-white/80 blur-3xl" />
                <div className="relative px-6 sm:px-10 lg:px-14 py-10 sm:py-14 lg:py-16">
                    <div className="flex items-center gap-3 mb-5">
                        <span className="w-8 sm:w-10 h-[1px] bg-black" />
                        <p className="text-[10px] sm:text-xs font-semibold tracking-[0.25em] text-gray-500">EASYBUY / JUNIORS</p>
                    </div>
                    <div className="max-w-3xl">
                        <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-semibold tracking-tight text-[#171717] leading-[1.05]">{pageTitle}</h1>
                        <p className="mt-5 max-w-xl text-sm sm:text-base leading-7 text-gray-500">{pageDescription}</p>
                    </div>
                    <div className="mt-7 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-500">
                        <button onClick={() => navigate('/juniors')} className="hover:text-black transition">Juniors</button>
                        {selectedGender && (
                            <>
                                <span>/</span>
                                <button
                                    onClick={() => navigate(`/juniors/${gender}`)}
                                    className={!subCategory ? 'text-black font-medium' : 'hover:text-black transition'}
                                >
                                    {selectedGender}
                                </button>
                            </>
                        )}
                        {selectedSubCategory && (
                            <>
                                <span>/</span>
                                <button
                                    onClick={() => navigate(`/juniors/${gender}/${subCategory}`)}
                                    className={!subSubCategory ? 'text-black font-medium' : 'hover:text-black transition'}
                                >
                                    {selectedSubCategory}
                                </button>
                            </>
                        )}
                        {selectedSubSubCategory && (
                            <>
                                <span>/</span>
                                <span className="text-black font-medium">{selectedSubSubCategory}</span>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {!gender && (
                <div className="mb-10">
                    <div className="mb-5">
                        <p className="text-xs font-semibold tracking-[0.2em] text-gray-400">SHOP JUNIORS</p>
                        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mt-1">Choose a collection</h2>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:gap-5">
                        {[
                            { tag: 'COLLECTION 01', label: 'Boys', path: '/juniors/boys' },
                            { tag: 'COLLECTION 02', label: 'Girls', path: '/juniors/girls' },
                        ].map((col) => (
                            <button
                                key={col.path}
                                onClick={() => navigate(col.path)}
                                className="group relative overflow-hidden rounded-2xl bg-[#f5f5f2] p-5 sm:p-7 text-left transition-all duration-300 hover:shadow-lg"
                            >
                                <div className="absolute -right-8 -bottom-8 w-28 h-28 rounded-full bg-white/70 transition-transform duration-500 group-hover:scale-150" />
                                <div className="relative flex items-end justify-between">
                                    <div>
                                        <p className="text-[10px] tracking-[0.2em] text-gray-400 font-semibold">{col.tag}</p>
                                        <h3 className="mt-2 text-2xl sm:text-3xl font-semibold text-gray-900">{col.label}</h3>
                                    </div>
                                    <ArrowRight size={20} className="text-gray-500 group-hover:translate-x-1 transition-transform" />
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {gender && !subCategory && (
                <div className="mb-10">
                    <div className="mb-5">
                        <p className="text-xs font-semibold tracking-[0.2em] text-gray-400">EXPLORE</p>
                        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mt-1">Shop {selectedGender}</h2>
                    </div>
                    <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-hide">
                        {Object.keys(categoryOptions.Kids?.[selectedGender] || {}).map((item) => {
                            const slug = item.toLowerCase().replace(/\s+/g, '-')
                            return (
                                <button
                                    key={item}
                                    onClick={() => navigate(`/juniors/${gender}/${slug}`)}
                                    className="shrink-0 rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium border border-gray-200 bg-white text-gray-600 hover:border-black hover:text-black transition-all duration-300"
                                >
                                    {item}
                                </button>
                            )
                        })}
                    </div>
                </div>
            )}

            {gender && selectedSubCategory && (
                <div className="mb-10">
                    <div className="mb-4">
                        <p className="text-xs font-semibold tracking-[0.2em] text-gray-400">EXPLORE</p>
                        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mt-1">Shop by style</h2>
                    </div>
                    <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-hide">
                        <button
                            onClick={() => navigate(`/juniors/${gender}/${subCategory}`)}
                            className={`shrink-0 rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium border transition-all duration-300 ${!subSubCategory ? 'bg-black text-white border-black' : 'bg-white text-gray-600 border-gray-200 hover:border-black hover:text-black'}`}
                        >
                            All
                        </button>
                        {subSubCategories.map((item) => {
                            const slug = item.toLowerCase().replace(/\s+/g, '-')
                            const isActive = subSubCategory?.toLowerCase() === slug
                            return (
                                <button
                                    key={item}
                                    onClick={() => navigate(`/juniors/${gender}/${subCategory}/${slug}`)}
                                    className={`shrink-0 rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium border transition-all duration-300 ${isActive ? 'bg-black text-white border-black' : 'bg-white text-gray-600 border-gray-200 hover:border-black hover:text-black'}`}
                                >
                                    {item}
                                </button>
                            )
                        })}
                    </div>
                </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5 mb-7">
                <div>
                    <p className="text-xs font-semibold tracking-[0.2em] text-gray-400 mb-1">COLLECTION</p>
                    <div className="flex items-center gap-3">
                        <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900">
                            {!gender ? 'All Juniors' : selectedSubSubCategory ? selectedSubSubCategory : selectedSubCategory ? selectedSubCategory : `All ${selectedGender}`}
                        </h2>
                        <span className="text-xs sm:text-sm text-gray-400">{filterProducts.length} items</span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setMobileFilterOpen(true)}
                        className="sm:hidden flex items-center gap-2 border border-gray-200 rounded-full px-4 py-2.5 text-xs font-medium"
                    >
                        <SlidersHorizontal size={15} /> Filter
                    </button>
                    <div className="relative">
                        <select
                            value={sortType}
                            onChange={(e) => setSortType(e.target.value)}
                            className="appearance-none bg-white border border-gray-200 rounded-full pl-4 pr-10 py-2.5 text-xs sm:text-sm text-gray-700 outline-none cursor-pointer hover:border-gray-400 focus:border-black transition"
                        >
                            <option value="relavent">Sort: Relevant</option>
                            <option value="low-high">Price: Low to High</option>
                            <option value="high-low">Price: High to Low</option>
                        </select>
                        <ChevronDown size={15} className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
                    </div>
                </div>
            </div>

            {(gender || subCategory || subSubCategory) && (
                <div className="flex flex-wrap items-center gap-2 mb-7">
                    <span className="text-xs text-gray-400">Showing:</span>
                    {gender && (
                        <div className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5 text-xs">
                            <span>{selectedGender}</span>
                            <button onClick={() => navigate('/juniors')} className="text-gray-400 hover:text-black transition"><X size={12} /></button>
                        </div>
                    )}
                    {selectedSubCategory && (
                        <div className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5 text-xs">
                            <span>{selectedSubCategory}</span>
                            <button onClick={() => navigate(`/juniors/${gender}`)} className="text-gray-400 hover:text-black transition"><X size={12} /></button>
                        </div>
                    )}
                    {selectedSubSubCategory && (
                        <div className="flex items-center gap-2 bg-black text-white rounded-full px-3 py-1.5 text-xs">
                            <span>{selectedSubSubCategory}</span>
                            <button onClick={() => navigate(`/juniors/${gender}/${subCategory}`)} className="text-gray-400 hover:text-white transition"><X size={12} /></button>
                        </div>
                    )}
                </div>
            )}

            {visibleProducts.length > 0 ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 sm:gap-x-5 lg:gap-x-6 gap-y-8 sm:gap-y-10">
                        {visibleProducts.map((item, index) => (
                            <ProductItem key={item._id || index} id={item._id} name={item.name} image={item.image} price={item.price} sizes={item.sizes} />
                        ))}
                    </div>
                    {hasMore && (
                        <div ref={loadMoreRef} className="h-12 flex items-center justify-center mt-8">
                            <span className="text-xs text-gray-400">Scroll for more products...</span>
                        </div>
                    )}
                </>
            ) : (
                <div className="min-h-[350px] flex items-center justify-center border border-dashed border-gray-200 rounded-3xl">
                    <div className="text-center px-6">
                        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-5">
                            <SlidersHorizontal size={22} className="text-gray-400" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">No products found</h3>
                        <p className="text-sm text-gray-400 mt-2 max-w-sm mx-auto">We couldn't find products in this collection. Try exploring another juniors category.</p>
                        <button
                            onClick={() => navigate('/juniors')}
                            className="mt-6 inline-flex items-center gap-2 bg-black text-white rounded-full px-5 py-2.5 text-xs font-medium hover:bg-gray-800 transition"
                        >
                            Explore Juniors <ArrowRight size={14} />
                        </button>
                    </div>
                </div>
            )}

            {filterProducts.length > 0 && (
                <div className="mt-16 sm:mt-20 border-t border-gray-100 pt-7 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-gray-400">Showing {visibleProducts.length} of {filterProducts.length} products</p>
                    <button
                        onClick={() => navigate('/juniors')}
                        className="group flex items-center gap-2 text-xs font-medium text-gray-700 hover:text-black transition"
                    >
                        View complete juniors collection
                        <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </button>
                </div>
            )}

            {mobileFilterOpen && (
                <div className="fixed inset-0 z-[100] sm:hidden">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileFilterOpen(false)} />
                    <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-[2rem] p-6">
                        <div className="flex items-center justify-between mb-7">
                            <div>
                                <p className="text-xs text-gray-400 tracking-wider">SORT PRODUCTS</p>
                                <h3 className="text-xl font-semibold mt-1">Refine your view</h3>
                            </div>
                            <button onClick={() => setMobileFilterOpen(false)} className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center"><X size={17} /></button>
                        </div>
                        <div className="space-y-2">
                            {[
                                { id: 'relavent', label: 'Relevant' },
                                { id: 'low-high', label: 'Price: Low to High' },
                                { id: 'high-low', label: 'Price: High to Low' },
                            ].map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => { setSortType(opt.id); setMobileFilterOpen(false) }}
                                    className={`w-full text-left px-4 py-4 rounded-xl text-sm border transition ${sortType === opt.id ? 'border-black bg-black text-white' : 'border-gray-200'}`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Kids