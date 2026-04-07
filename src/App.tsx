import { useState, useEffect } from 'react';
import Typewriter from './Typewriter';

interface HistoryItem {
  licensePlate: string;
  carType: string;
  estimation: string;
  timestamp: string;
}

function App() {
  const [licensePlate, setLicensePlate] = useState('');
  const [carType, setCarType] = useState('');
  const [estimation, setEstimation] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // 从localStorage加载历史记录
  useEffect(() => {
    const savedHistory = localStorage.getItem('licensePlateHistory');
    if (savedHistory) {
      setHistory(JSON.parse(savedHistory));
    }
  }, []);

  // 保存历史记录到localStorage
  useEffect(() => {
    localStorage.setItem('licensePlateHistory', JSON.stringify(history));
  }, [history]);

  // 判断车牌类型
  const determineCarType = (plate: string): string => {
    // 新能源车牌格式：沪A D12345（小型）或沪A 12345D（大型）
    const newEnergyRegex = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领A-Z]{1}[A-Z]{1}[D-F]{1}[A-Z0-9]{5}$/;
    if (newEnergyRegex.test(plate)) {
      return '新能源汽车';
    }
    // 燃油车牌格式：沪A 12345
    const fuelRegex = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领A-Z]{1}[A-Z]{1}[A-Z0-9]{5}$/;
    if (fuelRegex.test(plate)) {
      return '燃油车';
    }
    return '无效车牌';
  };

  // 调用大模型API
  const callAIAPI = async (plate: string, type: string) => {
    setLoading(true);
    setError('');
    
    try {
      // 配置API key（实际项目中建议从环境变量或配置文件中读取）
      const API_KEY = import.meta.env.VITE_DEEPSEEK_API_KEY || 'your-api-key-here';
      
      // 使用DeepSeek API
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content: import.meta.env.VITE_PROMPT_CONTENT || '你是一个车牌估价专家，请根据车牌号和车辆类型提供详细的估价信息，包括市场参考价、稀有度、收藏价值和建议售价。'
            },
            {
              role: 'user',
              content: `请估价车牌号${plate}，车辆类型为${type}`
            }
          ],
          max_tokens: 500
        })
      });
      
      if (!response.ok) {
        throw new Error('API调用失败');
      }
      
      const data = await response.json();
      const estimationResult = data.choices[0].message.content;
      
      setEstimation(estimationResult);
      
      // 更新历史记录
      const newHistoryItem: HistoryItem = {
        licensePlate: plate,
        carType: type,
        estimation: estimationResult,
        timestamp: new Date().toLocaleString()
      };
      
      setHistory(prev => {
        const updated = [newHistoryItem, ...prev];
        // 只保留最近5条记录
        return updated.slice(0, 5);
      });
    } catch (err) {
      setError('调用API失败，请稍后重试');
      console.error('API调用失败:', err);
      
      // 失败时使用模拟数据作为 fallback
      const mockEstimation = `车牌${plate}（${type}）的估计价值为：\n- 市场参考价：12-15万元\n- 稀有度：中等\n- 收藏价值：较高\n- 建议售价：13.5万元`;
      setEstimation(mockEstimation);
      
      const newHistoryItem: HistoryItem = {
        licensePlate: plate,
        carType: type,
        estimation: mockEstimation,
        timestamp: new Date().toLocaleString()
      };
      
      setHistory(prev => {
        const updated = [newHistoryItem, ...prev];
        return updated.slice(0, 5);
      });
    } finally {
      setLoading(false);
    }
  };

  // 处理估价按钮点击
  const handleEstimate = () => {
    if (!licensePlate) {
      setError('请输入车牌号');
      return;
    }
    
    const type = determineCarType(licensePlate);
    if (type === '无效车牌') {
      setError('请输入有效的车牌号');
      return;
    }
    
    setCarType(type);
    callAIAPI(licensePlate, type);
  };

  return (
    <div>
      <h1>车牌估价</h1>
      <div>
        <input
          type="text"
          placeholder="请输入车牌号（如：沪A12345）"
          value={licensePlate}
          onChange={(e) => setLicensePlate(e.target.value)}
        />
        <button onClick={handleEstimate} disabled={loading}>
          {loading ? '估价中...' : '估价'}
        </button>
      </div>
      
      {error && <div className="error">{error}</div>}
      
      {carType && (
        <div className="car-type">
          车辆类型：{carType}
        </div>
      )}
      
      <div className="result">
        <h2>估价结果</h2>
        {estimation ? (
          <div>
            <Typewriter text={estimation} />
          </div>
        ) : (
          ''
        )}
      </div>
      
      {history.length > 0 && (
        <div className="history">
          <h2>历史估价记录</h2>
          {history.map((item, index) => (
            <div key={index} className="history-item">
              <strong>车牌号：</strong>{item.licensePlate}<br />
              <strong>车辆类型：</strong>{item.carType}<br />
              <strong>估价时间：</strong>{item.timestamp}<br />
              <strong>估价结果：</strong>
              <div>
                <Typewriter text={item.estimation} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;