// ========== パスワード認証 ==========
const APP_PASSWORD = "1026";

function checkPassword() {
  const input = document.getElementById('passwordInput').value;
  const error = document.getElementById('passwordError');

  if (input === APP_PASSWORD) {
    localStorage.setItem('mealAppAuth', 'true');
    showApp();
  } else {
    error.classList.remove('hidden');
    document.getElementById('passwordInput').value = '';
  }
}

function showApp() {
  document.getElementById('passwordScreen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  renderRecipes();
}

document.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('mealAppAuth') === 'true') {
    showApp();
  } else {
    const input = document.getElementById('passwordInput');
    if (input) {
      input.focus();
      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') checkPassword();
      });
    }
  }
});

// ========== データ ==========
let recipes = JSON.parse(localStorage.getItem('mealRecipes') || '[]');
let currentPlan = JSON.parse(localStorage.getItem('mealPlan') || '[]');
let planHistory = JSON.parse(localStorage.getItem('mealHistory') || '[]');
let shoppingChecked = JSON.parse(localStorage.getItem('shoppingChecked') || '{}');
let editingId = null;
let currentImageBase64 = null;

function saveToStorage() {
  localStorage.setItem('mealRecipes', JSON.stringify(recipes));
  localStorage.setItem('mealPlan', JSON.stringify(currentPlan));
  localStorage.setItem('mealHistory', JSON.stringify(planHistory));
  localStorage.setItem('shoppingChecked', JSON.stringify(shoppingChecked));
}

// ========== タブ ==========
function showTab(name, btn) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.getElementById('tab-' + name).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');

  if (name === 'recipes') renderRecipes();
  if (name === 'plan') {
    renderPlan();
    renderHistory();
  }
  if (name === 'shopping') renderShoppingList();
}

// ========== 画像処理 ==========
function previewImage(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.size > 10 * 1024 * 1024) {
    alert('画像サイズが大きすぎます。10MB以下にしてください。');
    event.target.value = '';
    return;
  }

  resizeImage(file, 800, 0.7).then(base64 => {
    currentImageBase64 = base64;
    document.getElementById('imagePreview').innerHTML = `<img src="${base64}" alt="プレビュー">`;
    document.getElementById('removeImageBtn').classList.remove('hidden');
  }).catch(() => {
    alert('画像の読み込みに失敗しました');
  });
}

function removeImage() {
  currentImageBase64 = null;
  document.getElementById('recipeImage').value = '';
  document.getElementById('imagePreview').innerHTML = '';
  document.getElementById('removeImageBtn').classList.add('hidden');
}

function resizeImage(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round(height * maxWidth / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const base64 = canvas.toDataURL('image/jpeg', quality);
        resolve(base64);
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ========== 材料行 ==========
function addIngredientRow(name = '', quantity = '') {
  const area = document.getElementById('ingredientsArea');
  const row = document.createElement('div');
  row.className = 'ingredient-row';
  row.innerHTML = `
    <input type="text" placeholder="材料名（例：鶏もも肉）" class="ing-name" value="${name}">
    <input type="text" placeholder="量（例：300g）" class="ing-quantity" value="${quantity}">
  `;
  area.appendChild(row);
}

function resetIngredientArea() {
  document.getElementById('ingredientsArea').innerHTML = '';
  addIngredientRow();
}

// 数量テキストから数値と単位を分離する簡易パーサー
function parseQuantity(text) {
  if (!text) return { num: null, unit: '' };
  const cleaned = String(text).trim();
  const match = cleaned.match(/^([\d.\/]+)\s*(.*)$/);
  if (match) {
    let num = match[1];
    // 分数対応（簡易）
    if (num.includes('/')) {
      const parts = num.split('/');
      num = parseFloat(parts[0]) / parseFloat(parts[1]);
    } else {
      num = parseFloat(num);
    }
    return { num: isNaN(num) ? null : num, unit: match[2].trim() };
  }
  return { num: null, unit: cleaned };
}

// ========== レシピ保存・編集 ==========
function saveRecipe() {
  const name = document.getElementById('recipeName').value.trim();
  const baseServings = parseFloat(document.getElementById('baseServings').value) || 2;
  const category = document.getElementById('category').value;
  const instructions = document.getElementById('instructions').value.trim();

  if (!name) return alert('料理名を入力してください');

  const ingredients = [];
  document.querySelectorAll('.ingredient-row').forEach(row => {
    const n = row.querySelector('.ing-name').value.trim();
    const q = row.querySelector('.ing-quantity').value.trim();
    if (n) {
      ingredients.push({
        name: n,
        quantity: q || ''
      });
    }
  });

  if (ingredients.length === 0) return alert('材料を1つ以上入力してください');

  const recipeData = {
    name,
    baseServings,
    category,
    ingredients,
    instructions,
    image: currentImageBase64 || null
  };

  if (editingId) {
    const idx = recipes.findIndex(r => r.id === editingId);
    if (idx !== -1) {
      recipes[idx] = { ...recipeData, id: editingId };
    }
    cancelEdit();
    alert('レシピを更新しました');
  } else {
    recipes.push({
      ...recipeData,
      id: Date.now()
    });
    alert('レシピを保存しました');
  }

  document.getElementById('recipeName').value = '';
  document.getElementById('baseServings').value = 2;
  document.getElementById('instructions').value = '';
  resetIngredientArea();
  removeImage();
  saveToStorage();
  renderRecipes();
}

function editRecipe(id) {
  const r = recipes.find(r => r.id === id);
  if (!r) return;

  editingId = id;
  document.getElementById('formTitle').textContent = 'レシピを編集';
  document.getElementById('saveBtn').textContent = '変更を保存';
  document.getElementById('cancelEditBtn').classList.remove('hidden');

  document.getElementById('recipeName').value = r.name;
  document.getElementById('baseServings').value = r.baseServings;
  document.getElementById('category').value = r.category;
  document.getElementById('instructions').value = r.instructions || '';

  currentImageBase64 = r.image || null;
  if (r.image) {
    document.getElementById('imagePreview').innerHTML = `<img src="${r.image}" alt="プレビュー">`;
    document.getElementById('removeImageBtn').classList.remove('hidden');
  } else {
    removeImage();
  }

  document.getElementById('ingredientsArea').innerHTML = '';
  r.ingredients.forEach(ing => {
    // 旧データ形式との互換
    const quantity = ing.quantity != null
      ? ing.quantity
      : (ing.amount != null ? `${ing.amount}${ing.unit || ''}` : '');
    addIngredientRow(ing.name, quantity);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdit() {
  editingId = null;
  document.getElementById('formTitle').textContent = '新しいレシピを追加';
  document.getElementById('saveBtn').textContent = 'レシピを保存';
  document.getElementById('cancelEditBtn').classList.add('hidden');
  document.getElementById('recipeName').value = '';
  document.getElementById('baseServings').value = 2;
  document.getElementById('instructions').value = '';
  resetIngredientArea();
  removeImage();
}

function deleteRecipe(id) {
  if (!confirm('このレシピを削除しますか？')) return;
  recipes = recipes.filter(r => r.id !== id);
  saveToStorage();
  renderRecipes();
}

// ========== レシピ一覧（名前＋写真のみ） ==========
function renderRecipes() {
  const list = document.getElementById('recipeList');
  if (!list) return;

  const keyword = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const category = document.getElementById('filterCategory')?.value || '';

  let filtered = recipes;
  if (keyword) filtered = filtered.filter(r => r.name.toLowerCase().includes(keyword));
  if (category) filtered = filtered.filter(r => r.category === category);

  if (filtered.length === 0) {
    list.innerHTML = '<div class="empty">該当するレシピがありません</div>';
    return;
  }

  list.innerHTML = filtered.map(r => `
    <div class="recipe-item">
      ${r.image ? `<img src="${r.image}" class="recipe-thumb" alt="${r.name}">` : ''}
      <div class="recipe-item-content">
        <h3>${r.name}</h3>
        <div class="recipe-actions">
          <button class="btn-small" onclick="editRecipe(${r.id})">編集</button>
          <button class="btn-danger" onclick="deleteRecipe(${r.id})">削除</button>
        </div>
      </div>
    </div>
  `).join('');
}

// ========== 献立生成 ==========
function getRecentlyUsedIds() {
  const used = new Set();
  planHistory.slice(0, 3).forEach(h => {
    h.plan.forEach(day => {
      if (!day.isOuting) {
        day.meals.forEach(m => used.add(m.id));
      }
    });
  });
  return used;
}

function generatePlan() {
  if (recipes.length < 3) {
    alert('レシピを3つ以上登録してから生成してください');
    return;
  }

  const targetPeople = parseFloat(document.getElementById('targetPeople').value) || 2;
  const days = ['月', '火', '水', '木', '金', '土', '日'];
  const plan = [];
  const usedInThisPlan = new Set();
  const recentlyUsed = getRecentlyUsedIds();

  const mains = recipes.filter(r => r.category === '主菜');
  const sides = recipes.filter(r => r.category === '副菜');
  const soups = recipes.filter(r => r.category === '汁物');

  function pickRecipe(list) {
    if (!list.length) return null;
    const priority1 = list.filter(r => !usedInThisPlan.has(r.id) && !recentlyUsed.has(r.id));
    const priority2 = list.filter(r => !usedInThisPlan.has(r.id));
    const pool = priority1.length ? priority1 : (priority2.length ? priority2 : list);
    const selected = pool[Math.floor(Math.random() * pool.length)];
    usedInThisPlan.add(selected.id);
    return selected;
  }

  for (let i = 0; i < 7; i++) {
    const main = pickRecipe(mains);
    const side = pickRecipe(sides);
    const soup = pickRecipe(soups);

    const dayMeals = [];
    if (main) dayMeals.push(scaleRecipe(main, targetPeople));
    if (side) dayMeals.push(scaleRecipe(side, targetPeople));
    if (soup) dayMeals.push(scaleRecipe(soup, targetPeople));

    if (dayMeals.length === 0) {
      dayMeals.push(scaleRecipe(recipes[Math.floor(Math.random() * recipes.length)], targetPeople));
    }

    plan.push({
      day: days[i],
      isOuting: false,
      meals: dayMeals
    });
  }

  currentPlan = plan;

  planHistory.unshift({
    id: Date.now(),
    createdAt: new Date().toLocaleString('ja-JP'),
    people: targetPeople,
    plan: JSON.parse(JSON.stringify(plan))
  });
  if (planHistory.length > 10) planHistory = planHistory.slice(0, 10);

  shoppingChecked = {};
  saveToStorage();
  renderPlan();
  renderHistory();
  showTab('plan', document.querySelectorAll('.nav-btn')[1]);
}

function scaleRecipe(recipe, targetPeople) {
  const ratio = targetPeople / (recipe.baseServings || 2);

  return {
    id: recipe.id,
    name: recipe.name,
    category: recipe.category,
    baseServings: recipe.baseServings,
    instructions: recipe.instructions || '',
    image: recipe.image || null,
    scaledIngredients: (recipe.ingredients || []).map(ing => {
      // 新旧データ両対応
      let quantityText = ing.quantity;
      if (quantityText == null && ing.amount != null) {
        quantityText = `${ing.amount}${ing.unit || ''}`;
      }
      quantityText = quantityText || '';

      const parsed = parseQuantity(quantityText);
      let scaledText = quantityText;

      if (parsed.num != null) {
        const scaledNum = Math.round(parsed.num * ratio * 10) / 10;
        scaledText = scaledNum + (parsed.unit ? parsed.unit : '');
      }

      return {
        name: ing.name,
        quantity: scaledText
      };
    })
  };
}

// ========== 献立表示 ==========
function renderPlan() {
  const result = document.getElementById('planResult');
  if (!result) return;

  if (!currentPlan || currentPlan.length === 0) {
    result.innerHTML = '<div class="empty">まだ献立がありません</div>';
    return;
  }

  result.innerHTML = currentPlan.map((day, dayIndex) => `
    <div class="plan-day ${day.isOuting ? 'outing' : ''}">
      <div class="plan-day-header">
        <span class="day-badge">${day.day}曜日</span>
        <label style="font-size:0.85rem; display:flex; align-items:center; gap:6px;">
          <input type="checkbox" ${day.isOuting ? 'checked' : ''} onchange="toggleOuting(${dayIndex}, this.checked)">
          外食
        </label>
      </div>

      ${day.isOuting ? '<div class="meta">この日は外食のため材料は計算しません</div>' : 
        day.meals.map((m, mealIndex) => `
          <div class="meal-block">
            <div style="display:flex; gap:10px; align-items:center;">
              ${m.image ? `<img src="${m.image}" class="recipe-thumb" alt="">` : ''}
              <div>
                <div style="font-weight:600;">${m.name} <span class="meta">（${m.category}）</span></div>
                <div class="meta">
                  ${(m.scaledIngredients || []).map(i => `${i.name} ${i.quantity}`).join('、')}
                </div>
              </div>
            </div>
            <select class="change-select" onchange="changeMeal(${dayIndex}, ${mealIndex}, this.value)">
              <option value="">料理を変更...</option>
              ${recipes.map(r => `<option value="${r.id}" ${r.id === m.id ? 'selected' : ''}>${r.name}（${r.category}）</option>`).join('')}
            </select>
          </div>
        `).join('')
      }
    </div>
  `).join('');
}

function toggleOuting(dayIndex, isOuting) {
  currentPlan[dayIndex].isOuting = isOuting;
  if (isOuting) currentPlan[dayIndex].meals = [];
  saveToStorage();
  renderPlan();
  renderShoppingList();
}

function changeMeal(dayIndex, mealIndex, recipeId) {
  if (!recipeId) return;
  const recipe = recipes.find(r => r.id === Number(recipeId));
  if (!recipe) return;

  const targetPeople = parseFloat(document.getElementById('targetPeople').value) || 2;
  currentPlan[dayIndex].meals[mealIndex] = scaleRecipe(recipe, targetPeople);
  currentPlan[dayIndex].isOuting = false;
  saveToStorage();
  renderPlan();
  renderShoppingList();
}

// ========== 履歴 ==========
function renderHistory() {
  const list = document.getElementById('historyList');
  if (!list) return;

  if (planHistory.length === 0) {
    list.innerHTML = '<div class="empty">履歴はまだありません</div>';
    return;
  }

  list.innerHTML = planHistory.map(h => `
    <div class="history-item">
      <div>
        <div style="font-weight:600; font-size:0.95rem;">${h.createdAt}</div>
        <div class="meta">${h.people}人分</div>
      </div>
      <button class="btn-small" onclick="loadHistory(${h.id})">読み込む</button>
    </div>
  `).join('');
}

function loadHistory(id) {
  const h = planHistory.find(h => h.id === id);
  if (!h) return;
  currentPlan = JSON.parse(JSON.stringify(h.plan));
  document.getElementById('targetPeople').value = h.people;
  shoppingChecked = {};
  saveToStorage();
  renderPlan();
  alert('履歴の献立を読み込みました');
}

// ========== 買い物リスト ==========
function renderShoppingList() {
  const list = document.getElementById('shoppingList');
  if (!list) return;

  if (!currentPlan || currentPlan.length === 0) {
    list.innerHTML = '<div class="empty">先に献立を生成してください</div>';
    return;
  }

  // 材料名ごとに集計（簡易）
  const total = {};

  currentPlan.forEach(day => {
    if (day.isOuting) return;
    day.meals.forEach(meal => {
      (meal.scaledIngredients || []).forEach(ing => {
        const key = ing.name;
        if (!total[key]) {
          total[key] = {
            name: ing.name,
            quantities: []
          };
        }
        if (ing.quantity) {
          total[key].quantities.push(ing.quantity);
        }
      });
    });
  });

  const items = Object.values(total).sort((a, b) => a.name.localeCompare(b.name, 'ja'));

  if (items.length === 0) {
    list.innerHTML = '<div class="empty">材料はありません</div>';
    return;
  }

  list.innerHTML = items.map(item => {
    // 同じ単位なら合計を試みる
    let display = item.quantities.join(' + ');
    const parsedList = item.quantities.map(q => parseQuantity(q));
    const allHaveNum = parsedList.every(p => p.num != null);
    const sameUnit = parsedList.every(p => p.unit === parsedList[0].unit);

    if (allHaveNum && sameUnit && parsedList.length > 0) {
      const sum = parsedList.reduce((s, p) => s + p.num, 0);
      const rounded = Math.round(sum * 10) / 10;
      display = rounded + (parsedList[0].unit || '');
    }

    const key = item.name;
    const checked = shoppingChecked[key] ? 'checked' : '';

    return `
      <div class="shopping-item ${checked ? 'checked' : ''}">
        <input type="checkbox" ${checked} onchange="toggleCheck('${key}', this.checked)">
        <span>${item.name}</span>
        <span class="amount">${display}</span>
      </div>
    `;
  }).join('');
}

function toggleCheck(key, checked) {
  if (checked) shoppingChecked[key] = true;
  else delete shoppingChecked[key];
  saveToStorage();
  renderShoppingList();
}

function clearChecked() {
  shoppingChecked = {};
  saveToStorage();
  renderShoppingList();
}

function copyShoppingList() {
  const text = Array.from(document.querySelectorAll('.shopping-item'))
    .map(el => {
      const name = el.querySelector('span').textContent;
      const amount = el.querySelector('.amount').textContent;
      return `${name} ${amount}`;
    }).join('\n');
  navigator.clipboard.writeText(text).then(() => alert('買い物リストをコピーしました'));
}
