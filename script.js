const API_BASE = 'https://api.coingecko.com/api/v3';

let allCryptos = [];
let currentPage = 1;
let currentFilter = 'all';
let holdings = JSON.parse(localStorage.getItem('holdings')) || [];
let watchlist = JSON.parse(localStorage.getItem('watchlist')) || ['bitcoin', 'ethereum', 'tether'];

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    setupNavigation();
    setupTheme();
    setupModal();
    setupConverter();
    
    await loadMarketData();
    loadPortfolio();
    loadWatchlist();
    
    setTimeout(() => {
        document.getElementById('loader').classList.add('hidden');
    }, 1000);
    
    setInterval(() => loadMarketData(), 60000);
}

function setupNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    const pages = document.querySelectorAll('.page');
    const mobileMenu = document.getElementById('mobileMenu');
    const navMenu = document.getElementById('navMenu');
    
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            pages.forEach(p => p.classList.remove('active'));
            document.getElementById(page).classList.add('active');
            
            navMenu.classList.remove('active');
        });
    });
    
    mobileMenu.addEventListener('click', () => {
        navMenu.classList.toggle('active');
    });
    
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            filterCryptos();
        });
    });
    
    document.getElementById('prevPage').addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            loadMarketData();
        }
    });
    
    document.getElementById('nextPage').addEventListener('click', () => {
        currentPage++;
        loadMarketData();
    });
    
    document.getElementById('searchInput').addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        filterCryptos(query);
    });
}

function setupTheme() {
    const themeBtn = document.getElementById('themeBtn');
    const currentTheme = localStorage.getItem('theme') || 'dark';
    
    if (currentTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        themeBtn.textContent = '☀️';
    }
    
    themeBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const newTheme = current === 'light' ? 'dark' : 'light';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        themeBtn.textContent = newTheme === 'light' ? '☀️' : '🌙';
    });
}

async function loadMarketData() {
    try {
        const response = await fetch(`${API_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=${currentPage}&sparkline=false&price_change_percentage=1h,24h,7d`);
        allCryptos = await response.json();
        
        const globalResponse = await fetch(`${API_BASE}/global`);
        const globalData = await globalResponse.json();
        
        updateGlobalStats(globalData.data);
        displayCryptos(allCryptos);
    } catch (error) {
        console.error('Error loading market data:', error);
    }
}

function updateGlobalStats(data) {
    document.getElementById('totalMarketCap').textContent = formatCurrency(data.total_market_cap.usd);
    document.getElementById('total24hVolume').textContent = formatCurrency(data.total_volume.usd);
    document.getElementById('btcDominance').textContent = data.market_cap_percentage.btc.toFixed(1) + '%';
    document.getElementById('activeCryptos').textContent = data.active_cryptocurrencies.toLocaleString();
    
    const capChange = data.market_cap_change_percentage_24h_usd;
    const capChangeEl = document.getElementById('marketCapChange');
    capChangeEl.textContent = (capChange > 0 ? '+' : '') + capChange.toFixed(2) + '%';
    capChangeEl.className = 'stat-change ' + (capChange > 0 ? 'positive' : 'negative');
}

function displayCryptos(cryptos) {
    const tbody = document.getElementById('cryptoTableBody');
    
    tbody.innerHTML = cryptos.map((coin, index) => `
        <tr>
            <td>${(currentPage - 1) * 50 + index + 1}</td>
            <td>
                <div class="crypto-info">
                    <img src="${coin.image}" alt="${coin.name}" class="crypto-logo">
                    <div>
                        <div class="crypto-name">${coin.name}</div>
                        <div class="crypto-symbol">${coin.symbol.toUpperCase()}</div>
                    </div>
                </div>
            </td>
            <td class="crypto-price">${formatCurrency(coin.current_price)}</td>
            <td><span class="percentage ${coin.price_change_percentage_1h_in_currency >= 0 ? 'positive' : 'negative'}">${coin.price_change_percentage_1h_in_currency ? coin.price_change_percentage_1h_in_currency.toFixed(2) : '0.00'}%</span></td>
            <td><span class="percentage ${coin.price_change_percentage_24h >= 0 ? 'positive' : 'negative'}">${coin.price_change_percentage_24h ? coin.price_change_percentage_24h.toFixed(2) : '0.00'}%</span></td>
            <td><span class="percentage ${coin.price_change_percentage_7d_in_currency >= 0 ? 'positive' : 'negative'}">${coin.price_change_percentage_7d_in_currency ? coin.price_change_percentage_7d_in_currency.toFixed(2) : '0.00'}%</span></td>
            <td>${formatCurrency(coin.market_cap)}</td>
            <td>${formatCurrency(coin.total_volume)}</td>
            <td>
                <button class="action-btn" onclick="toggleWatchlist('${coin.id}')">
                    ${watchlist.includes(coin.id) ? '⭐' : '☆'}
                </button>
            </td>
        </tr>
    `).join('');
    
    document.getElementById('pageInfo').textContent = `Page ${currentPage}`;
}

function filterCryptos(query = '') {
    let filtered = [...allCryptos];
    
    if (query) {
        filtered = filtered.filter(coin => 
            coin.name.toLowerCase().includes(query) ||
            coin.symbol.toLowerCase().includes(query)
        );
    }
    
    switch(currentFilter) {
        case 'gainers':
            filtered.sort((a, b) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0));
            filtered = filtered.slice(0, 20);
            break;
        case 'losers':
            filtered.sort((a, b) => (a.price_change_percentage_24h || 0) - (b.price_change_percentage_24h || 0));
            filtered = filtered.slice(0, 20);
            break;
        case 'volume':
            filtered.sort((a, b) => b.total_volume - a.total_volume);
            filtered = filtered.slice(0, 20);
            break;
    }
    
    displayCryptos(filtered);
}

function toggleWatchlist(coinId) {
    const index = watchlist.indexOf(coinId);
    
    if (index > -1) {
        watchlist.splice(index, 1);
        showToast('Removed from watchlist');
    } else {
        watchlist.push(coinId);
        showToast('Added to watchlist');
    }
    
    localStorage.setItem('watchlist', JSON.stringify(watchlist));
    loadMarketData();
    loadWatchlist();
}

async function loadWatchlist() {
    const grid = document.getElementById('watchlistGrid');
    document.getElementById('watchlistCount').textContent = `${watchlist.length} coins`;
    
    if (watchlist.length === 0) {
        grid.innerHTML = '<p style="color: var(--text-secondary);">No coins in watchlist</p>';
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/coins/markets?vs_currency=usd&ids=${watchlist.join(',')}&order=market_cap_desc&sparkline=false&price_change_percentage=24h`);
        const coins = await response.json();
        
        grid.innerHTML = coins.map(coin => `
            <div class="watchlist-card">
                <div class="holding-header">
                    <div class="holding-crypto">
                        <img src="${coin.image}" alt="${coin.name}" class="crypto-logo">
                        <div>
                            <div class="crypto-name">${coin.name}</div>
                            <div class="crypto-symbol">${coin.symbol.toUpperCase()}</div>
                        </div>
                    </div>
                    <button class="action-btn" onclick="toggleWatchlist('${coin.id}')">⭐</button>
                </div>
                <div class="holding-amount">${formatCurrency(coin.current_price)}</div>
                <div class="holding-value">Market Cap: ${formatCurrency(coin.market_cap)}</div>
                <span class="percentage ${coin.price_change_percentage_24h >= 0 ? 'positive' : 'negative'}">
                    ${coin.price_change_percentage_24h >= 0 ? '+' : ''}${coin.price_change_percentage_24h.toFixed(2)}% (24h)
                </span>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading watchlist:', error);
    }
}

function setupModal() {
    const modal = document.getElementById('addHoldingModal');
    const addBtn = document.getElementById('addHoldingBtn');
    const closeBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelBtn');
    const confirmBtn = document.getElementById('confirmBtn');
    
    addBtn.addEventListener('click', () => {
        modal.classList.add('active');
    });
    
    closeBtn.addEventListener('click', () => {
        modal.classList.remove('active');
    });
    
    cancelBtn.addEventListener('click', () => {
        modal.classList.remove('active');
    });
    
    confirmBtn.addEventListener('click', () => {
        const crypto = document.getElementById('holdingCrypto').value;
        const amount = parseFloat(document.getElementById('holdingAmount').value);
        const price = parseFloat(document.getElementById('holdingPrice').value);
        
        if (amount && price) {
            holdings.push({ crypto, amount, purchasePrice: price, date: new Date().toISOString() });
            localStorage.setItem('holdings', JSON.stringify(holdings));
            modal.classList.remove('active');
            loadPortfolio();
            showToast('Holding added successfully');
            
            document.getElementById('holdingAmount').value = '';
            document.getElementById('holdingPrice').value = '';
        }
    });
}

async function loadPortfolio() {
    const grid = document.getElementById('holdingsGrid');
    
    if (holdings.length === 0) {
        grid.innerHTML = '<p style="color: var(--text-secondary);">No holdings yet. Add your first holding!</p>';
        document.getElementById('portfolioTotal').textContent = '$0.00';
        document.getElementById('portfolioChange').textContent = '+$0.00 (0%)';
        return;
    }
    
    try {
        const ids = [...new Set(holdings.map(h => h.crypto))].join(',');
        const response = await fetch(`${API_BASE}/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&sparkline=false`);
        const coins = await response.json();
        
        let totalValue = 0;
        let totalCost = 0;
        
        grid.innerHTML = holdings.map(holding => {
            const coin = coins.find(c => c.id === holding.crypto);
            if (!coin) return '';
            
            const currentValue = coin.current_price * holding.amount;
            const cost = holding.purchasePrice * holding.amount;
            const profit = currentValue - cost;
            const profitPercent = ((profit / cost) * 100);
            
            totalValue += currentValue;
            totalCost += cost;
            
            return `
                <div class="holding-card">
                    <div class="holding-header">
                        <div class="holding-crypto">
                            <img src="${coin.image}" alt="${coin.name}" class="crypto-logo">
                            <div>
                                <div class="crypto-name">${coin.name}</div>
                                <div class="crypto-symbol">${coin.symbol.toUpperCase()}</div>
                            </div>
                        </div>
                    </div>
                    <div class="holding-amount">${holding.amount.toFixed(4)} ${coin.symbol.toUpperCase()}</div>
                    <div class="holding-value">Value: ${formatCurrency(currentValue)}</div>
                    <div class="holding-value">Cost: ${formatCurrency(cost)}</div>
                    <span class="holding-profit percentage ${profit >= 0 ? 'positive' : 'negative'}">
                        ${profit >= 0 ? '+' : ''}${formatCurrency(profit)} (${profitPercent.toFixed(2)}%)
                    </span>
                </div>
            `;
        }).join('');
        
        const totalProfit = totalValue - totalCost;
        const totalProfitPercent = ((totalProfit / totalCost) * 100);
        
        document.getElementById('portfolioTotal').textContent = formatCurrency(totalValue);
        document.getElementById('portfolioChange').textContent = `${totalProfit >= 0 ? '+' : ''}${formatCurrency(totalProfit)} (${totalProfitPercent.toFixed(2)}%)`;
        
    } catch (error) {
        console.error('Error loading portfolio:', error);
    }
}

function setupConverter() {
    const fromAmount = document.getElementById('fromAmount');
    const fromCurrency = document.getElementById('fromCurrency');
    const toAmount = document.getElementById('toAmount');
    const toCurrency = document.getElementById('toCurrency');
    const swapBtn = document.getElementById('swapBtn');
    
    const convert = async () => {
        try {
            const response = await fetch(`${API_BASE}/simple/price?ids=${fromCurrency.value},${toCurrency.value}&vs_currencies=usd`);
            const data = await response.json();
            
            const fromPrice = data[fromCurrency.value].usd;
            const toPrice = data[toCurrency.value].usd;
            const rate = fromPrice / toPrice;
            
            toAmount.value = (fromAmount.value * rate).toFixed(8);
            
            document.getElementById('conversionRate').textContent = 
                `1 ${fromCurrency.value.toUpperCase()} = ${rate.toFixed(8)} ${toCurrency.value.toUpperCase()}`;
        } catch (error) {
            console.error('Conversion error:', error);
        }
    };
    
    fromAmount.addEventListener('input', convert);
    fromCurrency.addEventListener('change', convert);
    toCurrency.addEventListener('change', convert);
    
    swapBtn.addEventListener('click', () => {
        const tempCurrency = fromCurrency.value;
        fromCurrency.value = toCurrency.value;
        toCurrency.value = tempCurrency;
        convert();
    });
    
    convert();
}

function formatCurrency(value) {
    if (value >= 1e12) return '$' + (value / 1e12).toFixed(2) + 'T';
    if (value >= 1e9) return '$' + (value / 1e9).toFixed(2) + 'B';
    if (value >= 1e6) return '$' + (value / 1e6).toFixed(2) + 'M';
    if (value >= 1e3) return '$' + (value / 1e3).toFixed(2) + 'K';
    return '$' + value.toFixed(2);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

window.toggleWatchlist = toggleWatchlist;