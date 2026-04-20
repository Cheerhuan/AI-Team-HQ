
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// 辦公室環境物件 (精緻化基礎)
const ENV_OBJECTS = [
    {x: 100, y: 150, w: 96, h: 48, color: '#4a3d28', type: 'desk'},
    {x: 300, y: 200, w: 64, h: 64, color: '#2a4060', type: 'meeting_table'}
];

function render() {
    // 1. 清空畫布
    ctx.fillStyle = '#0f1923'; // 對應圖中的深色背景
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 2. 繪製環境層 (桌子/裝飾)
    ENV_OBJECTS.forEach(obj => {
        ctx.fillStyle = obj.color;
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        // 畫陰影細節
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(obj.x, obj.y + obj.h, obj.w, 8);
    });
    
    // 3. 繪製 Agent 並實現 Y-Sorting (正確遮擋邏輯)
    const renderList = [...window.agents];
    renderList.sort((a,b) => a.y - b.y);
    
    renderList.forEach(agent => {
        // Agent 陰影
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(agent.x + 16, agent.y + 32, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Agent 本體
        ctx.fillStyle = agent.color;
        ctx.fillRect(agent.x, agent.y, 32, 32);
        
        // 職業標籤 (精緻感)
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(agent.name, agent.x + 16, agent.y - 5);
    });
    
    requestAnimationFrame(render);
}
render();
