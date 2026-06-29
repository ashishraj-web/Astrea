"use client";

import { useEffect, useState } from "react";
import { ethers } from "ethers";
import {
    NFT_MARKETPLACE_ADDRESS,
    NFT_MARKETPLACE_ABI,
    BASIC_NFT_ADDRESS,
    BASIC_NFT_ABI,
} from "@/constants";

interface Listing {
    nftAddress: string;
    tokenId: number;
    price: string; // in ETH representation
    seller: string;
    imageURI: string;
    name: string;
}

type Tab = "marketplace" | "sell" | "proceeds" | "mint" | "activity" | "collection";

export default function Home() {
    // Connection State
    const [account, setAccount] = useState<string>("");
    const [isConnected, setIsConnected] = useState<boolean>(false);
    const [networkName, setNetworkName] = useState<string>("");

    // Marketplace State
    const [listings, setListings] = useState<Listing[]>([]);
    const [userProceeds, setUserProceeds] = useState<string>("0");
    const [ownedTokenIds, setOwnedTokenIds] = useState<number[]>([]);
    const [myNfts, setMyNfts] = useState<any[]>([]);
    const [activityLogs, setActivityLogs] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<Tab>("marketplace");

    // Form inputs
    const [nftAddressInput, setNftAddressInput] = useState<string>(BASIC_NFT_ADDRESS);
    const [tokenIdInput, setTokenIdInput] = useState<string>("");
    const [priceInput, setPriceInput] = useState<string>("");

    // Custom NFT Creation State
    const [customName, setCustomName] = useState<string>("");
    const [customDesc, setCustomDesc] = useState<string>("");
    const [customImageBase64, setCustomImageBase64] = useState<string>("");

    // UI Loading & Message
    const [loading, setLoading] = useState<boolean>(false);
    const [txMessage, setTxMessage] = useState<string>("");
    const [isMetaMaskInstalled, setIsMetaMaskInstalled] = useState<boolean>(true);

    // New UI-only state (no contract impact)
    const [searchQuery, setSearchQuery] = useState<string>("");

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                // Stores raw, original-quality Base64 string directly
                setCustomImageBase64(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    useEffect(() => {
        const hasEthereum = typeof window !== "undefined" && !!window.ethereum;
        setIsMetaMaskInstalled(hasEthereum);
        if (hasEthereum) {
            checkIfWalletConnected();
        }
    }, []);

    useEffect(() => {
        if (account) {
            fetchMarketplaceData();
        }
    }, [account]);

    // ==========================================
    // Core Wallet Functions
    // ==========================================
    async function checkIfWalletConnected() {
        if (typeof window !== "undefined" && window.ethereum) {
            try {
                const accounts = await window.ethereum.request({ method: "eth_accounts" });
                if (accounts.length > 0) {
                    setAccount(accounts[0]);
                    setIsConnected(true);
                    const provider = new ethers.BrowserProvider(window.ethereum);
                    const network = await provider.getNetwork();
                    setNetworkName(network.name === "unknown" ? "Localhost (31337)" : network.name);
                }
            } catch (error) {
                console.error("Error checking wallet connection", error);
            }
        }
    }

    async function connectWallet() {
        if (typeof window !== "undefined" && window.ethereum) {
            try {
                setLoading(true);
                const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
                setAccount(accounts[0]);
                setIsConnected(true);
                const provider = new ethers.BrowserProvider(window.ethereum);
                const network = await provider.getNetwork();
                setNetworkName(network.name === "unknown" ? "Localhost (31337)" : network.name);
            } catch (error) {
                console.error("Error connecting wallet", error);
            } finally {
                setLoading(false);
            }
        } else {
            alert("🦊 MetaMask is not installed! Please install the MetaMask extension in your browser to interact with this dApp.");
        }
    }

    // ==========================================
    // Fetch Marketplace State
    // ==========================================
    async function fetchMarketplaceData() {
        if (!window.ethereum) return;
        try {
            const provider = new ethers.BrowserProvider(window.ethereum);

            const code = await provider.getCode(NFT_MARKETPLACE_ADDRESS);
            if (code === "0x") {
                setTxMessage("⚠️ Marketplace contract not detected on this network! Make sure you ran 'npx hardhat node' and deployed the contracts to localhost.");
                setListings([]);
                return;
            }

            // 1. Fetch user proceeds
            const marketplaceContract = new ethers.Contract(
                NFT_MARKETPLACE_ADDRESS,
                NFT_MARKETPLACE_ABI,
                provider
            );
            const proceedsRaw = await marketplaceContract.getProceeds(account);
            setUserProceeds(ethers.formatEther(proceedsRaw));

            // 2. Scan NFT counter to check for listings dynamically
            const nftContract = new ethers.Contract(BASIC_NFT_ADDRESS, BASIC_NFT_ABI, provider);
            const tokenCounter = await nftContract.getTokenCounter();

            const activeListings: Listing[] = [];
            const userOwnedTokens: number[] = [];
            const ownedNftsList: any[] = [];

            for (let i = 0; i < Number(tokenCounter); i++) {
                let isUserOwner = false;
                try {
                    const owner = await nftContract.ownerOf(i);
                    if (owner.toLowerCase() === account.toLowerCase()) {
                        userOwnedTokens.push(i);
                        isUserOwner = true;
                    }
                } catch (err) {
                    console.log(`Failed checking ownership for Token #${i}`, err);
                }

                try {
                    const listing = await marketplaceContract.getListing(BASIC_NFT_ADDRESS, i);
                    const priceBig = listing[0];
                    const seller = listing[1];

                    // Fetch metadata if user owns it or if it is listed
                    if (isUserOwner || priceBig > 0n) {
                        let name = `NFT #${i}`;
                        let imageURI = "/ethereal_heart.png";
                        let description = "No description provided.";

                        try {
                            const rawUri = await nftContract.tokenURI(i);
                            if (rawUri.startsWith("data:application/json;base64,")) {
                                const base64Data = rawUri.split(",")[1];
                                const decodedJson = JSON.parse(atob(base64Data));
                                name = decodedJson.name || name;
                                description = decodedJson.description || description;

                                if (decodedJson.image === "local") {
                                    const localImg = localStorage.getItem(`nft_img_${i}`);
                                    if (localImg) {
                                        imageURI = localImg;
                                    }
                                } else {
                                    imageURI = decodedJson.image || imageURI;
                                }
                            }
                        } catch (err) {
                            console.log("Error decoding token URI, using default placeholders", err);
                        }

                        if (isUserOwner) {
                            ownedNftsList.push({
                                tokenId: i,
                                name: name,
                                description: description,
                                imageURI: imageURI,
                                isListed: priceBig > 0n,
                                price: priceBig > 0n ? ethers.formatEther(priceBig) : ""
                            });
                        }

                        if (priceBig > 0n) {
                            activeListings.push({
                                nftAddress: BASIC_NFT_ADDRESS,
                                tokenId: i,
                                price: ethers.formatEther(priceBig),
                                seller: seller,
                                imageURI: imageURI,
                                name: name
                            });
                        }
                    }
                } catch (e) {
                    console.log(`Token #${i} not listed or not found`);
                }
            }
            setListings(activeListings);
            setOwnedTokenIds(userOwnedTokens);
            setMyNfts(ownedNftsList);

            // 3. Fetch purchase history (ItemBought events)
            try {
                const boughtFilter = marketplaceContract.filters.ItemBought();
                const boughtEvents = await marketplaceContract.queryFilter(boughtFilter);

                const logs = boughtEvents.map((event) => {
                    const args = (event as any).args;
                    return {
                        buyer: args.buyer,
                        nftAddress: args.nftAddress,
                        tokenId: Number(args.tokenId),
                        price: ethers.formatEther(args.price),
                        txHash: event.transactionHash,
                    };
                });

                setActivityLogs(logs.reverse()); // Show newest purchases first
            } catch (err) {
                console.error("Error fetching purchase events", err);
            }

            if (txMessage.startsWith("⚠️")) {
                setTxMessage("");
            }
        } catch (error) {
            console.error("Error fetching marketplace data", error);
            setTxMessage("⚠️ Failed to load contract data. Check console for details.");
        }
    }

    // ==========================================
    // Web3 Marketplace Operations
    // ==========================================

    async function mintTestNft() {
        if (!isConnected) return;
        if (!customName || !customImageBase64) {
            alert("Please provide at least a Name and select an Image to mint your custom NFT.");
            return;
        }
        try {
            setLoading(true);
            setTxMessage("Minting your custom NFT to the blockchain...");
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const nftContract = new ethers.Contract(BASIC_NFT_ADDRESS, BASIC_NFT_ABI, signer);
            const tokenCounter = await nftContract.getTokenCounter();
            const newTokenId = Number(tokenCounter);

            // Store raw high-quality image locally in the browser
            localStorage.setItem(`nft_img_${newTokenId}`, customImageBase64);

            // Construct on-chain Base64 metadata JSON (without massive image string to save gas)
            const metadataObj = {
                name: customName,
                description: customDesc || "Created on Aurum",
                image: "local" // references browser storage
            };
            const metadataUri = "data:application/json;base64," + btoa(JSON.stringify(metadataObj));

            const tx = await nftContract.mintNft(metadataUri, {
                gasLimit: 1000000 // Only requires ~300k gas now since we aren't writing huge images on-chain!
            });
            await tx.wait(1);

            setTxMessage(`✅ Custom NFT "${customName}" minted successfully! Token ID is: ${newTokenId}.`);
            setCustomName("");
            setCustomDesc("");
            setCustomImageBase64("");

            // Fetch updated listings
            fetchMarketplaceData();
        } catch (error: any) {
            console.error(error);
            setTxMessage(`❌ Mint failed: ${error.reason || error.message}`);
        } finally {
            setLoading(false);
        }
    }

    async function listNft() {
        if (!isConnected) return;
        if (!tokenIdInput || !priceInput) {
            alert("Please provide both Token ID and Sale Price.");
            return;
        }
        try {
            setLoading(true);
            setTxMessage("Step 1/2: Approving marketplace to manage NFT...");
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const nftContract = new ethers.Contract(nftAddressInput, BASIC_NFT_ABI, signer);
            const marketplaceContract = new ethers.Contract(NFT_MARKETPLACE_ADDRESS, NFT_MARKETPLACE_ABI, signer);

            const approveTx = await nftContract.approve(NFT_MARKETPLACE_ADDRESS, tokenIdInput);
            await approveTx.wait(1);

            setTxMessage("Step 2/2: Listing item on marketplace...");
            const priceWei = ethers.parseEther(priceInput);
            const listTx = await marketplaceContract.listItem(nftAddressInput, tokenIdInput, priceWei);
            await listTx.wait(1);

            setTxMessage("✅ NFT successfully listed on the marketplace!");
            fetchMarketplaceData();
            setActiveTab("marketplace");
            setTokenIdInput("");
            setPriceInput("");
        } catch (error: any) {
            console.error(error);
            setTxMessage(`❌ Listing failed: ${error.reason || error.message}`);
        } finally {
            setLoading(false);
        }
    }

    async function buyNft(listing: Listing) {
        if (!isConnected) return;
        try {
            setLoading(true);
            setTxMessage(`Purchasing Token #${listing.tokenId}...`);
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const marketplaceContract = new ethers.Contract(NFT_MARKETPLACE_ADDRESS, NFT_MARKETPLACE_ABI, signer);
            const priceWei = ethers.parseEther(listing.price);

            const tx = await marketplaceContract.buyItem(listing.nftAddress, listing.tokenId, { value: priceWei });
            await tx.wait(1);

            setTxMessage("✅ NFT purchased successfully!");
            fetchMarketplaceData();
        } catch (error: any) {
            console.error(error);
            setTxMessage(`❌ Purchase failed: ${error.reason || error.message}`);
        } finally {
            setLoading(false);
        }
    }

    async function cancelListing(listing: Listing) {
        if (!isConnected) return;
        try {
            setLoading(true);
            setTxMessage(`Canceling Listing of Token #${listing.tokenId}...`);
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const marketplaceContract = new ethers.Contract(NFT_MARKETPLACE_ADDRESS, NFT_MARKETPLACE_ABI, signer);
            const tx = await marketplaceContract.cancelListing(listing.nftAddress, listing.tokenId);
            await tx.wait(1);

            setTxMessage("✅ Listing canceled successfully!");
            fetchMarketplaceData();
        } catch (error: any) {
            console.error(error);
            setTxMessage(`❌ Cancellation failed: ${error.reason || error.message}`);
        } finally {
            setLoading(false);
        }
    }

    async function claimProceeds() {
        if (!isConnected || userProceeds === "0") return;
        try {
            setLoading(true);
            setTxMessage("Claiming your sales proceeds...");
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const marketplaceContract = new ethers.Contract(NFT_MARKETPLACE_ADDRESS, NFT_MARKETPLACE_ABI, signer);
            const tx = await marketplaceContract.withdrawProceeds();
            await tx.wait(1);

            setTxMessage("✅ Proceeds successfully withdrawn to your wallet!");
            fetchMarketplaceData();
        } catch (error: any) {
            console.error(error);
            setTxMessage(`❌ Withdrawal failed: ${error.reason || error.message}`);
        } finally {
            setLoading(false);
        }
    }

    // ==========================================
    // Derived UI helpers (no contract impact)
    // ==========================================
    const NAV: { id: Tab; label: string }[] = [
        { id: "marketplace", label: "Explore" },
        { id: "mint", label: "Create" },
        { id: "sell", label: "List" },
        { id: "collection", label: "Collection" },
        { id: "activity", label: "Activity" },
    ];

    const filteredListings = listings.filter((l) =>
        l.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        l.tokenId.toString() === searchQuery.trim() ||
        l.seller.toLowerCase().includes(searchQuery.trim().toLowerCase())
    );

    const toastClass = txMessage.startsWith("✅")
        ? "toast-success"
        : txMessage.startsWith("❌") || txMessage.startsWith("⚠️")
        ? "toast-error"
        : "toast-info";

    const LogoMark = ({ size = "w-9 h-9", icon = "w-5.5 h-5.5" }: { size?: string; icon?: string }) => (
        <div className={`${size} rounded-xl flex items-center justify-center bg-gradient-to-br from-emerald-400 to-cyan-400 shadow-lg shadow-emerald-500/20 logo-glow`}>
            {/* Clean Line-Art Interlocking Handshake Symbol */}
            <svg className={`${icon} text-[#070b12]`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 17l2 2a1 1 0 0 0 1.4 0l4-4a1 1 0 0 0 0-1.4l-1.5-1.5a1 1 0 0 0-1.4 0L14 13.6" />
                <path d="M13 11l-2-2a1 1 0 0 0-1.4 0l-4 4a1 1 0 0 0 0 1.4l1.5 1.5a1 1 0 0 0 1.4 0L10 14.4" />
                <path d="M16 16l2-2a1 1 0 0 0 0-1.4l-1.5-1.5a1 1 0 0 0-1.4 0L14 12.2" />
                <path d="M8 8l-2 2a1 1 0 0 0 0 1.4l1.5 1.5a1 1 0 0 0 1.4 0L10 11.8" />
            </svg>
        </div>
    );

    // ==========================================
    // UI Layout
    // ==========================================
    return (
        <main className="min-h-screen bg-[#070b12] text-[#F1F5F9] pb-12">
            {/* MetaMask installation warning banner */}
            {!isMetaMaskInstalled && (
                <div className="bg-red-950/80 border-b border-red-500/30 text-red-300 py-3 px-6 text-center text-sm font-semibold flex items-center justify-center gap-2 flex-wrap">
                    <span>⚠️ MetaMask not detected. Please install the</span>
                    <a href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                        MetaMask extension
                    </a>
                    <span>to interact with the blockchain.</span>
                </div>
            )}

            {/* ============ TOP NAV (FULL WIDESCREEN) ============ */}
            <header className="w-full border-b border-[rgba(16,185,129,0.08)] bg-[#070b12]/85 backdrop-blur-xl sticky top-0 z-50">
                <div className="w-full px-4 sm:px-8 lg:px-12">
                    <div className="flex items-center justify-between h-16 gap-3">
                        {/* Brand */}
                        <button onClick={() => setActiveTab("marketplace")} className="flex items-center gap-3 shrink-0">
                            <div className="leading-none text-left">
                                <h1 className="text-2xl sm:text-3xl font-black tracking-tighter text-gradient font-brand logo-glow">Astrea</h1>
                                <p className="text-[8px] uppercase tracking-[0.24em] text-emerald-400 font-bold mt-1">Decentralized Art Hub</p>
                            </div>
                        </button>

                        {/* Center nav group (desktop) */}
                        <nav className="hidden lg:flex items-center gap-2 p-1.5 rounded-2xl bg-white/[0.03] border border-white/5">
                            {NAV.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => setActiveTab(item.id)}
                                    className={`px-6 py-2.5 rounded-xl text-xs uppercase tracking-wider font-bold transition-all ${
                                        activeTab === item.id
                                            ? "text-[#070b12] bg-gradient-to-r from-emerald-400 to-cyan-400 shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                                    }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </nav>

                        {/* Right actions */}
                        <div className="flex items-center gap-3 shrink-0 ml-auto lg:ml-0">
                            {/* Search (functional — filters Explore listings) */}
                            <div className="relative hidden md:block">
                                <svg className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        if (activeTab !== "marketplace") setActiveTab("marketplace");
                                    }}
                                    placeholder="Search assets..."
                                    className="w-40 lg:w-56 xl:w-72 bg-[#070b12]/50 border border-white/10 rounded-full pl-10 pr-4 py-2.5 text-xs uppercase tracking-wider accent-ring transition-colors"
                                />
                            </div>

                            {/* Network chip */}
                            {isConnected && (
                                <span className="hidden xl:flex items-center gap-1.5 text-xs px-4 py-2.5 rounded-xl border border-white/10 bg-[#070b12]/50 text-zinc-300 font-bold uppercase tracking-wider">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    {networkName}
                                </span>
                            )}

                            {/* Proceeds pill */}
                            {isConnected && (
                                <button
                                    onClick={() => setActiveTab("proceeds")}
                                    title="Your withdrawable proceeds"
                                    className="hidden sm:flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs font-bold uppercase tracking-wider hover:bg-emerald-500/20 transition-colors"
                                >
                                    <span className="text-emerald-400">◈</span>
                                    {Number(userProceeds).toFixed(3)}
                                </button>
                            )}

                            {/* Wallet */}
                            <button
                                onClick={connectWallet}
                                className={`px-5 py-2.5 text-xs rounded-xl font-bold uppercase tracking-wider flex items-center gap-2 shrink-0 transition-colors ${
                                    isConnected
                                        ? "border border-emerald-500/20 bg-emerald-500/5 text-emerald-200 hover:bg-emerald-500/10"
                                        : "glowing-btn-primary text-white"
                                }`}
                            >
                                {isConnected ? (
                                    <>
                                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                        <span className="font-mono text-xs">{account.slice(0, 6)}...{account.slice(-4)}</span>
                                    </>
                                ) : (
                                    <>
                                        {loading ? <span className="spinner" /> : "🦊"}
                                        <span className="hidden sm:inline">Connect Wallet</span>
                                        <span className="sm:hidden">Connect</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Mobile nav row */}
                    <div className="lg:hidden border-t border-white/5 flex gap-1 overflow-x-auto py-2">
                        {NAV.map((item) => (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                                    activeTab === item.id
                                        ? "text-emerald-300 bg-emerald-500/10"
                                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            {/* ============ HERO (Explore only) ============ */}
            {activeTab === "marketplace" && (
                <section className="relative overflow-hidden border-b border-[rgba(255,255,255,0.06)]">
                    <div className="absolute -top-24 left-1/4 w-[28rem] h-[28rem] rounded-full bg-violet-600/20 blur-3xl animate-float-slow" />
                    <div className="absolute -bottom-32 right-1/4 w-[28rem] h-[28rem] rounded-full bg-pink-500/15 blur-3xl animate-float-slow" style={{ animationDelay: "2s" }} />

                    <div className="max-w-3xl mx-auto px-6 sm:px-8 py-16 sm:py-24 text-center relative animate-fade-in-up">
                        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] px-3 py-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 text-violet-300 mb-7">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                            Live on-chain · Ethereum
                        </span>
                        <h2 className="text-4xl sm:text-6xl font-extrabold leading-[1.05] tracking-tight">
                            Mint, collect &amp; <span className="text-gradient">trade digital art</span>
                        </h2>
                        <p className="text-zinc-400 mt-6 max-w-xl mx-auto text-base sm:text-lg leading-relaxed">
                            A fully decentralized NFT marketplace. Every mint, listing, and sale runs
                            straight from your wallet — no middlemen, no custody.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 mt-9">
                            <button
                                onClick={() => document.getElementById("listings")?.scrollIntoView({ behavior: "smooth" })}
                                className="glowing-btn-primary text-white px-7 py-3 rounded-xl font-semibold text-sm"
                            >
                                Explore Marketplace
                            </button>
                            <button
                                onClick={() => setActiveTab("mint")}
                                className="px-7 py-3 rounded-xl font-semibold text-sm border border-white/15 bg-white/5 hover:bg-white/10 transition-colors"
                            >
                                Create an NFT
                            </button>
                        </div>
                        <div className="flex items-center justify-center divide-x divide-white/10 mt-14">
                            <div className="px-7">
                                <p className="text-3xl font-extrabold text-gradient">{listings.length}</p>
                                <p className="text-xs text-zinc-500 uppercase tracking-wide mt-1">Listed</p>
                            </div>
                            <div className="px-7">
                                <p className="text-3xl font-extrabold text-gradient">{activityLogs.length}</p>
                                <p className="text-xs text-zinc-500 uppercase tracking-wide mt-1">Sales</p>
                            </div>
                            <div className="px-7">
                                <p className="text-3xl font-extrabold text-gradient">{myNfts.length}</p>
                                <p className="text-xs text-zinc-500 uppercase tracking-wide mt-1">You own</p>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            <div className="w-full px-6 sm:px-12 lg:px-16 mt-10">
                {/* Status Bar */}
                {txMessage && (
                    <div className={`mb-6 toast-base ${toastClass} animate-fade-in`}>
                        {loading && <span className="spinner mt-0.5 shrink-0" />}
                        <span>{txMessage}</span>
                    </div>
                )}

                {/* ============ EXPLORE / MARKETPLACE ============ */}
                {activeTab === "marketplace" && (
                    <div id="listings" className="animate-fade-in scroll-mt-24">
                        <div className="flex items-end justify-between mb-6 flex-wrap gap-2">
                            <div>
                                <h2 className="text-2xl font-bold">Explore Listings</h2>
                                <p className="text-sm text-zinc-500 mt-1">
                                    {searchQuery
                                        ? `Results for “${searchQuery}”`
                                        : "Live NFTs available to buy on-chain."}
                                </p>
                            </div>
                            <span className="text-xs px-3 py-1.5 rounded-full border border-white/10 bg-white/5 text-zinc-300 font-semibold">
                                {filteredListings.length} shown
                            </span>
                        </div>

                        {loading && listings.length === 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <div key={i} className="glass-panel rounded-2xl overflow-hidden">
                                        <div className="h-48 skeleton" />
                                        <div className="p-5 space-y-3">
                                            <div className="h-4 w-2/3 rounded skeleton" />
                                            <div className="h-3 w-1/2 rounded skeleton" />
                                            <div className="h-9 w-full rounded-lg skeleton" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : filteredListings.length === 0 ? (
                            <div className="glass-panel p-14 text-center rounded-2xl">
                                <div className="text-5xl mb-4">🪙</div>
                                <p className="text-zinc-300 font-semibold">
                                    {searchQuery ? "No assets match your search" : "No active listings yet"}
                                </p>
                                <p className="text-zinc-500 text-sm mt-1">
                                    {searchQuery ? "Try a different name." : "Be the first to list an NFT on Aurum."}
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
                                {filteredListings.map((listing, index) => (
                                    <div
                                        key={`${listing.tokenId}-${index}`}
                                        className="glass-panel glass-hover rounded-2xl overflow-hidden flex flex-col group animate-fade-in-up"
                                        style={{ animationDelay: `${index * 60}ms` }}
                                    >
                                        <div className="h-48 bg-zinc-800 flex items-center justify-center border-b border-[rgba(255,255,255,0.06)] overflow-hidden relative">
                                            <img src={listing.imageURI} alt={listing.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                                            {account.toLowerCase() === listing.seller.toLowerCase() ? (
                                                <span className="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-md bg-violet-500/90 text-white font-bold uppercase tracking-wider shadow backdrop-blur-sm">
                                                    Your Listing
                                                </span>
                                            ) : (
                                                <span className="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-md bg-pink-500/90 text-white font-bold uppercase tracking-wider shadow backdrop-blur-sm">
                                                    For Sale
                                                </span>
                                            )}
                                        </div>
                                        <div className="p-5 flex-1 flex flex-col justify-between">
                                            <div>
                                                <h3 className="font-bold text-lg mb-1 truncate">{listing.name}</h3>
                                                <p className="text-xs text-zinc-400 font-mono mb-4">
                                                    Seller: {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
                                                </p>
                                            </div>
                                            <div>
                                                <div className="flex justify-between items-center mb-4 px-3 py-2 rounded-lg bg-white/5 border border-white/5">
                                                    <span className="text-zinc-400 text-xs uppercase tracking-wide">Price</span>
                                                    <span className="font-bold text-pink-400">Ξ {listing.price}</span>
                                                </div>
                                                {account.toLowerCase() === listing.seller.toLowerCase() ? (
                                                    <button onClick={() => cancelListing(listing)} disabled={loading} className="w-full py-2.5 bg-red-600/20 hover:bg-red-600/35 border border-red-500/30 text-red-300 text-sm font-semibold rounded-lg transition-colors">
                                                        Cancel Listing
                                                    </button>
                                                ) : (
                                                    <button onClick={() => buyNft(listing)} disabled={loading} className="w-full py-2.5 glowing-btn-success text-white text-sm font-semibold rounded-lg">
                                                        Buy Now
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ============ LIST ITEM ============ */}
                {activeTab === "sell" && (
                    <div className="max-w-md mx-auto animate-fade-in">
                        <div className="glass-panel p-8 rounded-2xl">
                            <h2 className="text-2xl font-bold mb-1">List an NFT</h2>
                            <p className="text-sm text-zinc-500 mb-6">Approve &amp; list an NFT you own for sale.</p>
                            <div className="flex flex-col gap-5">
                                <div>
                                    <label className="block text-sm text-zinc-400 mb-2">NFT Contract Address</label>
                                    <input type="text" value={nftAddressInput} onChange={(e) => setNftAddressInput(e.target.value)} className="w-full bg-[#0a1018] border border-white/10 rounded-lg px-4 py-2.5 text-sm accent-ring transition-colors" />
                                </div>
                                <div>
                                    <label className="block text-sm text-zinc-400 mb-2">Token ID</label>
                                    <input type="number" placeholder="e.g. 0" value={tokenIdInput} onChange={(e) => setTokenIdInput(e.target.value)} className="w-full bg-[#0a1018] border border-white/10 rounded-lg px-4 py-2.5 text-sm accent-ring transition-colors" />
                                    {ownedTokenIds.length > 0 ? (
                                        <p className="text-xs text-violet-400 mt-2 font-medium">ℹ️ Your owned Token IDs: {ownedTokenIds.join(", ")}</p>
                                    ) : (
                                        <p className="text-xs text-zinc-500 mt-2 font-medium">⚠️ You don&apos;t own any tokens on this contract yet. Mint one first!</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm text-zinc-400 mb-2">Sale Price (ETH)</label>
                                    <input type="text" placeholder="e.g. 0.1" value={priceInput} onChange={(e) => setPriceInput(e.target.value)} className="w-full bg-[#0a1018] border border-white/10 rounded-lg px-4 py-2.5 text-sm accent-ring transition-colors" />
                                </div>
                                <button onClick={listNft} disabled={loading || !isConnected} className="w-full py-3 glowing-btn-primary text-white text-sm font-semibold rounded-lg mt-2 flex items-center justify-center gap-2">
                                    {loading && <span className="spinner" />}
                                    {!isConnected ? "Connect Wallet to List" : "Approve & List"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============ PROCEEDS ============ */}
                {activeTab === "proceeds" && (
                    <div className="max-w-md mx-auto animate-fade-in">
                        <div className="glass-panel p-8 rounded-2xl text-center relative overflow-hidden">
                            <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full bg-pink-500/15 blur-3xl" />
                            <div className="relative">
                                <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-zinc-400 font-semibold mb-6">
                                    <span className="w-1.5 h-1.5 rounded-full bg-pink-400" /> Withdrawable Balance
                                </span>
                                <div className="flex items-baseline justify-center gap-2 mb-2">
                                    <span className="text-5xl font-extrabold text-gradient">{userProceeds}</span>
                                    <span className="text-xl font-bold text-zinc-400">ETH</span>
                                </div>
                                <p className="text-zinc-500 text-sm mb-8">Proceeds accumulated from your NFT sales.</p>
                                <button onClick={claimProceeds} disabled={loading || userProceeds === "0"} className={`w-full py-3 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 ${userProceeds === "0" ? "bg-zinc-800 border border-zinc-700 text-zinc-500 cursor-not-allowed" : "glowing-btn-success text-white"}`}>
                                    {loading && <span className="spinner" />}
                                    Withdraw Proceeds
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============ CREATE — LIVE PREVIEW STUDIO ============ */}
                {activeTab === "mint" && (
                    <div className="w-full max-w-7xl mx-auto animate-fade-in">
                        <div className="mb-8">
                            <span className="text-xs font-bold uppercase tracking-[0.18em] text-violet-400">Creation Studio</span>
                            <h2 className="text-3xl font-extrabold mt-1">Create a new asset</h2>
                            <p className="text-zinc-500 text-sm mt-2">Build your NFT and watch it render live, then mint it permanently on-chain.</p>
                        </div>

                        <div className="grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] gap-8 items-start">
                            {/* Live preview card */}
                            <div className="lg:sticky lg:top-28">
                                <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500 font-semibold mb-3 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" /> Live preview
                                </p>
                                <div className="glass-panel rounded-2xl overflow-hidden">
                                    <div className="h-72 bg-zinc-900 relative flex items-center justify-center overflow-hidden">
                                        {customImageBase64 ? (
                                            <img src={customImageBase64} alt="Live preview" className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="text-center text-zinc-600 px-6">
                                                <svg className="w-10 h-10 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.4} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                <p className="text-xs mt-3">Your artwork renders here</p>
                                            </div>
                                        )}
                                        <span className="absolute top-3 left-3 text-[10px] px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-violet-300 font-bold uppercase tracking-wider border border-violet-500/30">
                                            ★ Preview
                                        </span>
                                    </div>
                                    <div className="p-5">
                                        <h3 className="font-bold text-lg truncate">{customName || "Untitled asset"}</h3>
                                        <p className="text-xs text-zinc-500 line-clamp-2 mt-1 min-h-[2.25rem]">
                                            {customDesc || "Your description will appear here as you type."}
                                        </p>
                                        <div className="flex justify-between items-center mt-4 px-3 py-2 rounded-lg bg-white/5 border border-white/5">
                                            <span className="text-zinc-400 text-xs uppercase tracking-wide">Creator</span>
                                            <span className="font-mono text-xs text-zinc-300">
                                                {isConnected ? `${account.slice(0, 6)}...${account.slice(-4)}` : "Not connected"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Form */}
                            <div className="glass-panel p-7 sm:p-8 rounded-2xl flex flex-col gap-6">
                                <div>
                                    <label className="block text-sm text-zinc-300 mb-2 font-semibold">Artwork <span className="text-violet-400">*</span></label>
                                    <label className="flex flex-col items-center justify-center gap-2 w-full py-9 border border-dashed border-white/15 rounded-xl bg-[#0A0E1A] cursor-pointer hover:border-violet-500/60 hover:bg-violet-500/5 transition-colors text-center">
                                        <svg className="w-8 h-8 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.9A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 12l3-3m0 0l3 3m-3-3v9" /></svg>
                                        <span className="text-sm text-zinc-400">
                                            {customImageBase64 ? <span className="text-violet-400 font-semibold">Change image</span> : <><span className="text-violet-400 font-semibold">Click to upload</span> an image</>}
                                        </span>
                                        <span className="text-[11px] text-zinc-600">PNG, JPG, GIF — stored locally in high resolution</span>
                                        <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                                    </label>
                                </div>

                                <div>
                                    <label className="block text-sm text-zinc-300 mb-2 font-semibold">Name <span className="text-blue-400">*</span></label>
                                    <input type="text" placeholder="e.g. Genesis Heart #01" value={customName} onChange={(e) => setCustomName(e.target.value)} className="w-full bg-[#0a1018] border border-white/10 rounded-lg px-4 py-2.5 text-sm accent-ring transition-colors" />
                                </div>

                                <div>
                                    <label className="block text-sm text-zinc-300 mb-2 font-semibold">Description</label>
                                    <textarea placeholder="Describe the lore, rarity, or utility..." value={customDesc} onChange={(e) => setCustomDesc(e.target.value)} rows={4} className="w-full bg-[#0a1018] border border-white/10 rounded-lg px-4 py-2.5 text-sm accent-ring transition-colors resize-none" />
                                </div>

                                <div className="text-xs text-zinc-500 flex items-start gap-2 bg-white/[0.03] border border-white/5 rounded-lg p-3">
                                    <span className="text-violet-400 mt-px">ⓘ</span>
                                    <span>Metadata is written on-chain as Base64 JSON. The full-resolution image is cached in your browser to keep gas low.</span>
                                </div>

                                <button
                                    onClick={mintTestNft}
                                    disabled={loading || !isConnected || !customName.trim() || !customImageBase64}
                                    className="w-full py-3 glowing-btn-primary text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2"
                                >
                                    {loading && <span className="spinner" />}
                                    {!isConnected
                                        ? "Connect Wallet to Mint"
                                        : !customImageBase64
                                        ? "Upload an image to mint"
                                        : !customName.trim()
                                        ? "Add a name to mint"
                                        : "Mint NFT"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============ ACTIVITY ============ */}
                {activeTab === "activity" && (
                    <div className="w-full max-w-7xl mx-auto animate-fade-in">
                        <h2 className="text-2xl font-bold mb-1">Sales Log</h2>
                        <p className="text-sm text-zinc-500 mb-6">On-chain record of completed purchases.</p>
                        {activityLogs.length === 0 ? (
                            <div className="glass-panel p-14 text-center rounded-2xl">
                                <div className="text-5xl mb-4">📜</div>
                                <p className="text-zinc-300 font-semibold">No activity yet</p>
                                <p className="text-zinc-500 text-sm mt-1">Purchases will appear here once an NFT is bought.</p>
                            </div>
                        ) : (
                            <div className="glass-panel rounded-2xl overflow-hidden overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[640px]">
                                    <thead>
                                        <tr className="border-b border-[rgba(255,255,255,0.06)] bg-white/5 text-xs text-zinc-400 uppercase font-semibold">
                                            <th className="p-4">Action</th>
                                            <th className="p-4">Buyer Address</th>
                                            <th className="p-4 text-center">Token ID</th>
                                            <th className="p-4 text-right">Price Paid</th>
                                            <th className="p-4 text-center">Tx Hash</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[rgba(255,255,255,0.06)] text-sm">
                                        {activityLogs.map((log, index) => (
                                            <tr key={index} className="hover:bg-white/5 transition-colors">
                                                <td className="p-4 font-medium text-pink-400">🛒 Bought</td>
                                                <td className="p-4 font-mono text-zinc-300">
                                                    {log.buyer.slice(0, 6)}...{log.buyer.slice(-4)}
                                                    {log.buyer.toLowerCase() === account.toLowerCase() && " (You)"}
                                                </td>
                                                <td className="p-4 text-center font-bold text-violet-400">#{log.tokenId}</td>
                                                <td className="p-4 text-right font-semibold text-pink-400">Ξ {log.price}</td>
                                                <td className="p-4 text-center font-mono text-xs text-zinc-500">
                                                    <a href={`https://sepolia.etherscan.io/tx/${log.txHash}`} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-violet-400">
                                                        {log.txHash.slice(0, 10)}...
                                                    </a>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* ============ COLLECTION ============ */}
                {activeTab === "collection" && (
                    <div className="animate-fade-in">
                        <div className="flex items-end justify-between mb-6 flex-wrap gap-2">
                            <div>
                                <h2 className="text-2xl font-bold">My Collection</h2>
                                <p className="text-sm text-zinc-500 mt-1">NFTs currently owned by your wallet.</p>
                            </div>
                            <span className="text-xs px-3 py-1.5 rounded-full border border-white/10 bg-white/5 text-zinc-300 font-semibold">{myNfts.length} owned</span>
                        </div>
                        {myNfts.length === 0 ? (
                            <div className="glass-panel p-14 text-center rounded-2xl">
                                <div className="text-5xl mb-4">🖼️</div>
                                <p className="text-zinc-300 font-semibold">Your collection is empty</p>
                                <p className="text-zinc-500 text-sm mt-1">Head to the <span className="text-violet-400 font-medium">Create</span> tab to mint your first asset.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
                                {myNfts.map((nft, index) => (
                                    <div key={index} className="glass-panel glass-hover rounded-2xl overflow-hidden flex flex-col justify-between group animate-fade-in-up" style={{ animationDelay: `${index * 60}ms` }}>
                                        <div>
                                            <div className="h-48 bg-zinc-800 flex items-center justify-center border-b border-[rgba(255,255,255,0.06)] overflow-hidden relative">
                                                <img src={nft.imageURI} alt={nft.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                                                {nft.isListed ? (
                                                    <span className="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-md bg-pink-500 text-white font-bold uppercase tracking-wider shadow backdrop-blur-sm">Listed · Ξ {nft.price}</span>
                                                ) : (
                                                    <span className="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-md bg-zinc-700 text-white font-bold uppercase tracking-wider shadow backdrop-blur-sm">In Wallet</span>
                                                )}
                                            </div>
                                            <div className="p-5">
                                                <h3 className="font-bold text-lg mb-1 truncate">{nft.name}</h3>
                                                <p className="text-xs text-zinc-400 mb-2 font-semibold">Token ID: #{nft.tokenId}</p>
                                                <p className="text-xs text-zinc-500 line-clamp-2">{nft.description}</p>
                                            </div>
                                        </div>
                                        <div className="p-5 pt-0">
                                            {!nft.isListed ? (
                                                <button onClick={() => { setTokenIdInput(nft.tokenId.toString()); setActiveTab("sell"); }} className="w-full py-2.5 glowing-btn-primary text-white text-xs font-semibold rounded-lg">
                                                    List for Sale
                                                </button>
                                            ) : (
                                                <button disabled className="w-full py-2.5 bg-zinc-800 border border-zinc-700 text-zinc-500 text-xs font-semibold rounded-lg cursor-not-allowed">
                                                    Currently Listed
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

        </main>
    );
}
