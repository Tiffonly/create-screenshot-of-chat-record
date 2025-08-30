(() => {
  const $ = (id) => document.getElementById(id);

  const userNameInput = $('userName');
  const petNameInput = $('petName');
  const chatTextInput = $('chatText');
  const userAvatarInput = $('userAvatar');
  const petAvatarInput = $('petAvatar');
  const bgImageInput = $('bgImage');
  const renderBtn = $('renderBtn');
  const downloadBtn = $('downloadBtn');
  const formatSelect = $('formatSelect');
  const chatList = $('chatList');
  const chatTitle = $('chatTitle');
  const chatCanvas = $('chat-canvas');

  // 存储上传的图片
  let userAvatarUrl = null;
  let petAvatarUrl = null;
  let bgImageUrl = null;

  // 检查html2canvas是否可用
  function checkHtml2Canvas() {
    if (typeof html2canvas === 'undefined') {
      alert('html2canvas库未加载，无法生成图片。\n\n请尝试：\n1. 刷新页面\n2. 检查网络连接\n3. 使用Chrome或Edge浏览器');
      return false;
    }
    return true;
  }

  // 处理图片上传
  function handleImageUpload(file, type) {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve(null);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        resolve(e.target.result);
      };
      reader.onerror = () => {
        reject(new Error('图片读取失败'));
      };
      reader.readAsDataURL(file);
    });
  }

  // 设置背景图
  function setBackgroundImage() {
    const chatBody = $('chatList');
    if (bgImageUrl) {
      chatBody.style.setProperty('--bg-image', `url(${bgImageUrl})`);
      chatBody.classList.add('has-bg');
    } else {
      chatBody.style.removeProperty('--bg-image');
      chatBody.classList.remove('has-bg');
    }
  }

  function parseChatLines(text, userName, petName) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const messages = [];
    const cnColon = '\uFF1A'; // 中文冒号：
    const userPrefix = `${userName}${cnColon}`;
    const petPrefix = `${petName}${cnColon}`;

    for (const line of lines) {
      if (line.startsWith(userPrefix)) {
        messages.push({ role: 'user', name: userName, text: line.slice(userPrefix.length).trim() });
      } else if (line.startsWith(petPrefix)) {
        messages.push({ role: 'pet', name: petName, text: line.slice(petPrefix.length).trim() });
      }
    }

    return messages;
  }

  function clearChatList() {
    while (chatList.firstChild) chatList.removeChild(chatList.firstChild);
  }

  function createAvatar(name, avatarUrl) {
    const div = document.createElement('div');
    div.className = 'avatar';
    
    if (avatarUrl) {
      const img = document.createElement('img');
      img.src = avatarUrl;
      img.alt = name;
      img.onerror = () => {
        // 如果图片加载失败，回退到文字头像
        div.textContent = name.slice(0, 1);
      };
      div.appendChild(img);
    } else {
      div.textContent = name.slice(0, 1);
    }
    
    return div;
  }

  function createBubble(text) {
    const div = document.createElement('div');
    div.className = 'bubble';
    div.textContent = text;
    return div;
  }

  function renderMessages(messages, userName, petName) {
    clearChatList();
    chatTitle.textContent = petName;

    messages.forEach(msg => {
      const isUser = msg.role === 'user';
      const wrapper = document.createElement('div');
      wrapper.className = `msg ${isUser ? 'right' : 'left'}`;

      if (isUser) {
        // right: bubble then avatar
        wrapper.appendChild(createBubble(msg.text));
        wrapper.appendChild(document.createElement('div')); // spacer
        wrapper.appendChild(createAvatar(userName, userAvatarUrl));
      } else {
        // left: avatar then bubble
        wrapper.appendChild(createAvatar(petName, petAvatarUrl));
        wrapper.appendChild(document.createElement('div')); // spacer
        wrapper.appendChild(createBubble(msg.text));
      }

      chatList.appendChild(wrapper);
    });

    // 设置背景图
    setBackgroundImage();
  }

  async function exportAsImage() {
    // 检查html2canvas是否可用
    if (!checkHtml2Canvas()) {
      return;
    }

    // Temporarily adjust for clean export
    document.body.classList.add('exporting');
    downloadBtn.disabled = true;
    
    try {
      const canvas = await html2canvas(chatCanvas, {
        scale: Math.max(2, Math.ceil(window.devicePixelRatio || 1)),
        backgroundColor: '#efefef',
        useCORS: true,
        logging: false,
        allowTaint: true, // 允许跨域内容
        foreignObjectRendering: false // 禁用外部对象渲染以提高兼容性
      });
      
      const fmt = (formatSelect && formatSelect.value === 'jpeg') ? 'image/jpeg' : 'image/png';
      const ext = fmt === 'image/jpeg' ? 'jpg' : 'png';
      const fileName = `wechat_chat_${Date.now()}.${ext}`;

      // IE兼容下载方案
      const isIE = navigator.userAgent.indexOf('MSIE') !== -1 || navigator.userAgent.indexOf('Trident') !== -1;
      
      if (isIE) {
        // IE浏览器：在新窗口中显示图片，用户右键保存
        const dataUrl = canvas.toDataURL(fmt, 0.92);
        const newWindow = window.open('', '_blank');
        newWindow.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>聊天截图 - 右键另存为</title>
            <style>
              body { margin: 0; padding: 20px; background: #f0f0f0; text-align: center; }
              .save-hint { margin-bottom: 20px; color: #666; font-family: Arial; }
              img { max-width: 100%; border: 1px solid #ccc; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            </style>
          </head>
          <body>
            <div class="save-hint">
              <h3>聊天截图已生成</h3>
              <p>请右键点击下方图片，选择"图片另存为..."来保存图片</p>
              <p>建议文件名：${fileName}</p>
            </div>
            <img src="${dataUrl}" alt="聊天截图" />
          </body>
          </html>
        `);
        newWindow.document.close();
        return;
      }

      // 现代浏览器下载方案
      const triggerDownload = (blobOrUrl) => {
        let url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (typeof blobOrUrl !== 'string') URL.revokeObjectURL(url);
      };

      if (canvas.toBlob) {
        canvas.toBlob((blob) => {
          if (!blob) {
            const dataUrl = canvas.toDataURL(fmt, 0.92);
            triggerDownload(dataUrl);
            return;
          }
          // Edge/IE fallback
          if (window.navigator && 'msSaveOrOpenBlob' in window.navigator) {
            window.navigator.msSaveOrOpenBlob(blob, fileName);
            return;
          }
          triggerDownload(blob);
        }, fmt, 0.92);
      } else {
        const dataUrl = canvas.toDataURL(fmt, 0.92);
        triggerDownload(dataUrl);
      }
    } catch (e) {
      console.error('导出失败:', e);
      alert('导出失败：' + (e.message || '未知错误') + '\n\n可能的原因：\n1. html2canvas库加载问题\n2. 浏览器兼容性问题\n3. 页面内容过于复杂\n\n建议：\n1. 刷新页面重试\n2. 使用Chrome或Edge浏览器\n3. 简化聊天内容');
    } finally {
      document.body.classList.remove('exporting');
      downloadBtn.disabled = false;
    }
  }

  // 监听头像上传
  userAvatarInput.addEventListener('change', async (e) => {
    try {
      userAvatarUrl = await handleImageUpload(e.target.files[0], 'user');
      if (userAvatarUrl) {
        console.log('用户头像上传成功');
      }
    } catch (error) {
      alert('用户头像上传失败：' + error.message);
    }
  });

  petAvatarInput.addEventListener('change', async (e) => {
    try {
      petAvatarUrl = await handleImageUpload(e.target.files[0], 'pet');
      if (petAvatarUrl) {
        console.log('宠物头像上传成功');
      }
    } catch (error) {
      alert('宠物头像上传失败：' + error.message);
    }
  });

  // 监听背景图上传
  bgImageInput.addEventListener('change', async (e) => {
    try {
      bgImageUrl = await handleImageUpload(e.target.files[0], 'background');
      if (bgImageUrl) {
        console.log('背景图上传成功');
        setBackgroundImage();
      }
    } catch (error) {
      alert('背景图上传失败：' + error.message);
    }
  });

  renderBtn.addEventListener('click', () => {
    const userName = (userNameInput.value || '').trim();
    const petName = (petNameInput.value || '').trim();
    const text = chatTextInput.value || '';

    if (!userName || !petName) {
      alert('请先输入用户名与宠物名');
      return;
    }

    const messages = parseChatLines(text, userName, petName);
    if (messages.length === 0) {
      alert('没有解析到有效的聊天记录。请检查每行是否以"用户名："或"宠物名："开头');
      return;
    }

    renderMessages(messages, userName, petName);
    downloadBtn.disabled = false;
  });

  downloadBtn.addEventListener('click', exportAsImage);
})();


