
// 擬人化：引入工作流程邏輯
const WORK_STATIONS = {
    'Developer': {tx: 2, ty: 3},
    'Researcher': {tx: 11, ty: 3},
    'Security': {tx: 18, ty: 11}
};

function updateAgentBehavior(char, agentData) {
    // 根據身分移動到專屬座位
    const station = WORK_STATIONS[agentData.role] || {tx: 5, ty: 5};
    
    // 狀態模擬：隨機切換思考與作業
    if (Math.random() < 0.03) {
        agentData.status = ['busy', 'thinking', 'idle'][Math.floor(Math.random()*3)];
    }
    
    // 顯示任務細節
    if (agentData.status === 'busy') {
        char.speechText = "正在處理任務: " + agentData.role;
        char.speechTimer = 60;
    }
}
