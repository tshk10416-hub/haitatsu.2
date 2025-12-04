// 1. 地図の初期化
const map = L.map('map').setView([35.681236, 139.767125], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

let currentMarker = null;
let savedDestinations = JSON.parse(localStorage.getItem('destinations')) || [];
const markersLayer = L.layerGroup().addTo(map);

// 2. 地図クリック時の処理
map.on('click', async function(e) {
    setPinAt(e.latlng.lat, e.latlng.lng, true);
});

// 汎用ピン設置関数
async function setPinAt(lat, lng, fetchAddress = false) {
    // 既存マーカー削除
    if (currentMarker) map.removeLayer(currentMarker);
    
    // 新しいマーカー設置
    currentMarker = L.marker([lat, lng]).addTo(map);
    
    // 隠しフィールド更新
    document.getElementById('latInput').value = lat;
    document.getElementById('lngInput').value = lng;

    if (fetchAddress) {
        // 逆ジオコーディング（座標→住所）
        const addressInput = document.getElementById('addressInput');
        addressInput.value = "住所を取得中...";
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
            const data = await response.json();
            addressInput.value = data.display_name || "住所不明";
        } catch (error) {
            addressInput.value = "";
            alert("住所の取得に失敗しました。");
        }
    }
}

// 3. 住所から地図を検索する処理
document.getElementById('searchAddressBtn').addEventListener('click', async () => {
    const address = document.getElementById('addressInput').value;
    if (!address) {
        alert("住所を入力してください");
        return;
    }

    // OpenStreetMapの検索APIを利用
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`);
        const data = await response.json();

        if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lng = parseFloat(data[0].lon);
            
            // 地図を移動
            map.setView([lat, lng], 16);
            // ピンを設置（住所取得は不要なのでfalse）
            setPinAt(lat, lng, false);
        } else {
            alert("場所が見つかりませんでした。住所を詳しく入力するか、地図から探してください。");
        }
    } catch (error) {
        alert("検索中にエラーが発生しました。");
    }
});

// 4. 登録ボタンの処理
document.getElementById('addBtn').addEventListener('click', addDestination);

function addDestination() {
    const address = document.getElementById('addressInput').value;
    const name = document.getElementById('nameInput').value;
    const company = document.getElementById('companyInput').value;
    const deliveryTime = document.getElementById('deliveryTimeInput').value; // 新規
    const note = document.getElementById('noteInput').value; // 新規
    const lat = document.getElementById('latInput').value;
    const lng = document.getElementById('lngInput').value;

    if (!lat) {
        alert("地図上の場所が決まっていません。住所検索するか、地図をクリックしてください。");
        return;
    }
    if (!address && !name && !company) {
        alert("住所、名前、会社名のいずれかを入力してください。");
        return;
    }

    const newDest = {
        id: Date.now(),
        address: address,
        name: name,
        company: company,
        deliveryTime: deliveryTime,
        note: note,
        lat: parseFloat(lat),
        lng: parseFloat(lng)
    };

    savedDestinations.push(newDest);
    saveToStorage();
    
    // 入力フォームのリセット
    document.getElementById('nameInput').value = '';
    document.getElementById('companyInput').value = '';
    document.getElementById('addressInput').value = '';
    document.getElementById('deliveryTimeInput').value = '';
    document.getElementById('noteInput').value = '';
    if (currentMarker) map.removeLayer(currentMarker);
    document.getElementById('latInput').value = '';

    renderList();
    renderMarkers();
    alert("登録しました！続けて次の住所を入力できます。");
}

// 5. データ保存
function saveToStorage() {
    localStorage.setItem('destinations', JSON.stringify(savedDestinations));
}

// 6. リスト描画（デザイン強化）
function renderList(filterText = "") {
    const listArea = document.getElementById('listArea');
    listArea.innerHTML = "";

    const filtered = savedDestinations.filter(d => {
        const searchStr = (d.address + d.name + d.company + d.note).toLowerCase();
        return searchStr.includes(filterText.toLowerCase());
    });

    filtered.forEach(d => {
        const div = document.createElement('div');
        div.className = 'destination-item';
        div.onclick = () => {
            map.setView([d.lat, d.lng], 17);
            window.scrollTo({ top: 0, behavior: 'smooth' }); // 地図へスクロール
        };

        // 表示用HTMLの組み立て
        let html = `
            <div class="item-header">
                <span class="item-title">${d.name || ''} ${d.company ? (d.name ? '/ ' : '') + d.company : (d.name ? '' : '(名称なし)')}</span>
                ${d.deliveryTime ? `<span class="delivery-time-badge">${d.deliveryTime}</span>` : ''}
            </div>
            <div class="item-address">📍 ${d.address}</div>
        `;
        
        if (d.note) {
            html += `<div class="item-note">📝 ${d.note}</div>`;
        }

        html += `
            <div class="item-actions">
                <button class="delete-btn" data-id="${d.id}">削除</button>
            </div>
        `;

        div.innerHTML = html;
        listArea.appendChild(div);
    });

    // 削除ボタンのイベント
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteItem(parseInt(e.target.dataset.id));
        });
    });
}

// 7. ピン描画（ポップアップ情報追加）
function renderMarkers() {
    markersLayer.clearLayers();
    savedDestinations.forEach(d => {
        let popupContent = `<b>${d.name || ''} ${d.company || ''}</b><br>${d.address}`;
        if(d.deliveryTime) popupContent += `<br>⏰ ${d.deliveryTime}`;
        if(d.note) popupContent += `<br>📝 ${d.note}`;

        L.marker([d.lat, d.lng])
            .bindPopup(popupContent)
            .addTo(markersLayer);
    });
}

// 8. 検索イベント
document.getElementById('searchInput').addEventListener('keyup', function() {
    renderList(this.value);
});

// 9. 削除機能
function deleteItem(id) {
    if(confirm('この配達先を削除しますか？')) {
        savedDestinations = savedDestinations.filter(d => d.id !== id);
        saveToStorage();
        renderList(document.getElementById('searchInput').value);
        renderMarkers();
    }
}

// 初期表示
renderList();
renderMarkers();