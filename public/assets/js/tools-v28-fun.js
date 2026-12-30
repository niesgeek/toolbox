/* ==========================================================================
   cfi.ccwu.cc — Fun Box v2.8 additions
   emoji · Emoji 表情选择器
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* 每项格式：emoji 空格 中文名/关键词（空格分隔） */
  const EMOJI_DATA = {
    smileys: {
      zh: '表情', icon: '😀', items: [
        '😀 笑脸 开心 微笑 grin happy', '😃 大笑 开心 smiley', '😄 眯眼笑 开心 smile', '😁 露齿笑 嘿嘿 grin', '😆 大笑 眯眼 laugh', '😅 尴尬笑 汗 sweat', '🤣 笑哭 笑死 rofl', '😂 笑哭 眼泪 joy',
        '🙂 微笑 轻笑 slight', '🙃 倒脸 反话 upside', '😉 眨眼 暗示 wink', '😊 害羞笑 开心 blush', '😇 天使 无辜 innocent', '🥰 喜欢 爱心 爱 love', '😍 花痴 爱心 喜欢 heart', '🤩 星星眼 崇拜 star',
        '😘 飞吻 亲亲 kiss', '😗 亲亲 嘟嘴 kissing', '☺️ 微笑  relaxed', '😚 闭眼亲亲 kiss', '😙 微笑亲亲 kiss', '🥲 含泪笑 感动 苦笑', '😋 好吃 吐舌 馋 yum', '😛 吐舌 调皮 tongue',
        '😜 眨眼吐舌 调皮 wink', '🤪 疯狂 搞怪 crazy', '😝 眯眼吐舌 调皮', '🤑 发财 钱 金钱 money', '🤗 拥抱 抱抱 hug', '🤭 捂嘴 偷笑 噗', '🤫 嘘 安静 秘密 shh', '🤔 思考 想想 疑惑 thinking',
        '🤐 闭嘴 保密 拉链', '🤨 挑眉 怀疑 疑惑', '😐 无语 面无表情 neutral', '😑 无语 冷漠 expressionless', '😶 沉默 无语 没嘴', '😏 得意 坏笑 smirk', '😒 不爽 无语 撇嘴', '🙄 翻白眼 无语 白眼',
        '😬 尴尬 龇牙 咧嘴', '🤥 说谎 长鼻子 骗', '😌 松口气 释然 安心', '😔 失落 难过 叹气', '😪 困 睡 瞌睡', '🤤 流口水 馋 想吃', '😴 睡觉 困 晚安 sleep', '😷 口罩 生病 感冒 mask',
        '🤒 发烧 生病 体温计', '🤕 受伤 绷带 头', '🤢 恶心 想吐 难受', '🤮 呕吐 吐 不舒服', '🥵 热 中暑 汗', '🥶 冷 冻 发抖', '🥴 晕 醉 迷糊', '😵 晕倒 眼冒金星 死机',
        '🤯 爆炸 震惊 头炸', '🤠 牛仔 得意 帽子', '🥳 庆祝 派对 开心', '🥸 伪装 假胡子 眼镜', '😎 墨镜 酷 帅 cool', '🤓 书呆子 眼镜 学霸 nerd', '🧐 单片眼镜 仔细 审视', '😕 困惑 不解 疑惑',
        '😟 担心 忧虑 不安', '🙁 难过 皱眉 不开心', '☹️ 难过 撇嘴 伤心', '😮 惊讶 张嘴 哇', '😯 惊讶 安静 嘘', '😲 吃惊 震惊 咦', '😳 脸红 害羞 尴尬', '🥺 委屈 可怜 求求',
        '😦 错愕 张嘴 惊讶', '😧 惊愕 担心 痛苦', '😨 害怕 恐惧 吓', '😰 冷汗 焦虑 紧张', '😥 难过 冷汗 失望', '😢 哭 流泪 伤心 cry', '😭 大哭 泪奔 呜呜 sob', '😱 惊恐 尖叫 吓死 scream',
        '😖 纠结 苦恼 困扰', '😣 痛苦 忍耐 难受', '😞 失望 沮丧 难过', '😓 汗 累 尴尬', '😩 疲惫 难受 啊', '😫 累 崩溃 烦躁', '🥱 打哈欠 困 无聊', '😤 哼 生气 傲慢',
        '😡 生气 愤怒 红脸 angry', '😠 生气 愤怒 皱眉', '🤬 骂人 愤怒 爆粗', '😈 恶魔笑 坏笑 调皮', '👿 恶魔 生气 坏', '💀 骷髅 死了 笑死 skull', '☠️ 骷髅 危险 毒', '💩 便便 屎 poop',
        '🤡 小丑  clown', '👻 幽灵 鬼 万圣节 ghost', '👽 外星人 外星 alien', '🤖 机器人 自动 助手 robot'
      ]
    },
    gestures: {
      zh: '手势', icon: '👍', items: [
        '👍 赞 点赞 好 棒 thumbsup', '👎 踩 差评 不行 thumbsdown', '👌 好的 ok 没问题', '🤌 捏手 要啥 意大利', '🤏 一点点 小 捏', '✌️ 耶 胜利 剪刀手 peace',
        '🤞 好运 交叉手指 祈祷', '🤟 爱你 手势 love', '🤘 摇滚 金属 酷', '🤙 打电话  shaka 六', '👈 左指 左边 这只', '👉 右指 右边 这只',
        '👆 上指 上面 注意', '👇 下指 下面 这里', '☝️ 一指 上面 第一', '👋 挥手 你好 再见 hi', '🤚 举手 示意 停', '🖐️ 手掌 五 停',
        '✋ 举手 停 嗨', '🖖 瓦肯举手 祝好运', '👏 鼓掌 拍手 棒', '🙌 欢呼 举手 耶', '👐 张开手 拥抱 欢迎', '🤲 双手 捧 祈祷',
        '🤝 握手 合作 你好 handshake', '🙏 拜托 谢谢 祈祷 please', '✍️ 写字 签名 手写', '💅 美甲 涂指甲 无所谓', '🤳 自拍 拍照 手机', '💪 加油 肌肉 强壮 努力',
        '🦾 机械臂 力量 假肢', '🖕 竖中指 鄙视', '👂 耳朵 听 偷听', '🦻 助听器 耳朵', '👃 鼻子 闻 嗅', '🧠 大脑 脑子 聪明',
        '🫀 心脏 心 跳动', '🫁 肺 呼吸', '🦷 牙齿 牙', '🦴 骨头 骨架', '👀 眼睛 看 瞄 关注', '👁️ 眼睛 单眼 看',
        '👅 舌头 馋 舔', '👄 嘴 嘴唇 亲', '🫶 比心 爱心 喜欢'
      ]
    },
    animals: {
      zh: '动物自然', icon: '🐼', items: [
        '🐶 狗 小狗 汪 dog', '🐱 猫 小猫 喵 cat', '🐭 老鼠 鼠', '🐹 仓鼠 鼠', '🐰 兔子 兔 萌 rabbit', '🦊 狐狸 狡猾 聪明', '🐻 熊 熊大 棕熊', '🐼 熊猫 国宝 滚滚 panda',
        '🐨 考拉 树袋熊 萌', '🐯 老虎 虎 霸气 tiger', '🦁 狮子 狮 王 lion', '🐮 牛 奶牛 哞 cow', '🐷 猪 小猪 哼哼 pig', '🐸 青蛙 蛙 呱呱', '🐵 猴子 猴 悟空 monkey', '🙈 捂眼猴 没眼看 害羞',
        '🙉 捂耳猴 不听 拒绝', '🙊 捂嘴猴 不说 保密', '🐔 鸡 小鸡 咕咕', '🐧 企鹅 可爱 qq', '🐦 鸟 小鸟 啾啾', '🐤 小鸡 黄鸡 萌', '🦆 鸭 鸭子 嘎嘎', '🦅 鹰 老鹰 雄鹰',
        '🦉 猫头鹰 熬夜 夜猫子', '🦇 蝙蝠 夜行', '🐺 狼 狼嚎', '🐗 野猪 猪', '🐴 马 小马 奔腾', '🦄 独角兽 魔法 梦幻', '🐝 蜜蜂 勤劳 嗡嗡 bee', '🐛 毛毛虫 幼虫 虫',
        '🦋 蝴蝶 美丽 蜕变', '🐌 蜗牛 慢慢来 慢', '🐞 瓢虫 七星瓢虫', '🐜 蚂蚁 勤奋 小', '🦗 蟋蟀 蛐蛐', '🕷️ 蜘蛛 网', '🦂 蝎子 毒', '🐢 乌龟 慢慢 龟',
        '🐍 蛇 蛇年 灵蛇', '🦎 蜥蜴 壁虎', '🐙 章鱼 八爪鱼', '🦑 鱿鱼 墨鱼', '🦐 虾 小虾 虾米', '🦞 龙虾 小龙虾', '🦀 螃蟹 蟹 横着走', '🐡 河豚 鱼 鼓',
        '🐠 热带鱼 鱼 小鱼', '🐟 鱼 摸鱼 年年有余 fish', '🐬 海豚 聪明', '🐳 鲸鱼 喷水 大', '🦈 鲨鱼 凶', '🐊 鳄鱼 伪装', '🌵 仙人掌 沙漠 绿植', '🎄 圣诞树 圣诞 节日',
        '🌲 松树 常青树 树', '🌳 大树 树 自然', '🌴 椰子树 海滩 度假', '🌱 幼苗 发芽 新芽 成长', '🌿 草药 叶子 绿', '☘️ 三叶草 幸运 绿', '🍀 四叶草 幸运 好运 luck', '🍁 枫叶 秋天 红枫',
        '🍂 落叶 秋天 秋', '🍃 叶子 风 飘', '🌷 郁金香 花 春天', '🌹 玫瑰 花 爱情 浪漫', '🌺 芙蓉 花 大红花', '🌸 樱花 花 春天 粉色', '🌼 雏菊 花 春天', '🌻 向日葵 花 阳光 积极',
        '🌞 太阳 晴天 暖', '🌝 月亮脸 满月', '🌚 新月脸 黑脸', '⭐ 星星 星 收藏 标星 star', '🌟 闪亮星 发光 闪耀', '✨ 闪亮 星星 魔法 sparkle', '⚡ 闪电 雷 快 电量', '🔥 火 燃烧 热门 火 hot',
        '🌈 彩虹 好运 缤纷', '☀️ 太阳 晴天 阳光', '⛅ 多云 云 晴', '☁️ 云 多云 云朵 cloud', '🌧️ 下雨 雨 雨天', '⛈️ 雷雨 打雷 暴雨', '❄️ 雪花 雪 冷 冬天 snow', '☃️ 雪人 冬天 圣诞',
        '🌊 海浪 浪 冲浪', '💧 水滴 汗 一滴', '🌙 月亮 晚安 夜晚 moon', '🌍 地球 世界 全球 环保', '🌎 地球 美洲 世界', '🌏 地球 亚洲 世界', '🌕 满月 月亮 圆月', '🌑 新月 月亮 黑月'
      ]
    },
    food: {
      zh: '美食', icon: '🍔', items: [
        '🍎 苹果 水果 平安', '🍊 橘子 橙子 水果 大吉', '🍋 柠檬 酸 水果', '🍌 香蕉 水果 蕉绿', '🍉 西瓜 夏天 水果 吃瓜', '🍇 葡萄 水果 紫', '🍓 草莓 水果 甜', '🫐 蓝莓 水果',
        '🍒 樱桃 车厘子 水果', '🍑 桃子 水果 桃', '🥭 芒果 水果', '🍍 菠萝 凤梨 水果', '🥥 椰子 水果', '🥝 猕猴桃 奇异果 水果', '🍅 番茄 西红柿 蔬菜', '🥑 牛油果 鳄梨',
        '🌽 玉米 玉米棒', '🥕 胡萝卜 萝卜 兔子', '🥒 黄瓜 蔬菜', '🥬 生菜 青菜 蔬菜', '🥦 西兰花 花椰菜 蔬菜', '🧄 大蒜 蒜', '🧅 洋葱 葱', '🥔 土豆 马铃薯',
        '🍠 红薯 地瓜 烤红薯', '🥐 牛角包 可颂 面包', '🥯 贝果 面包', '🍞 面包 吐司 toast', '🥖 法棍 面包', '🥨 椒盐卷饼 蝴蝶饼', '🧀 奶酪 芝士 cheese', '🥚 鸡蛋 蛋 早餐',
        '🍳 煎蛋 鸡蛋 平底锅 早餐', '🧈 黄油 奶油', '🥞 松饼 煎饼 早餐', '🧇 华夫饼 早餐', '🍔 汉堡 汉堡包 快餐 burger', '🍟 薯条 快餐 fries', '🍕 披萨 比萨 pizza', '🌭 热狗 热狗肠',
        '🥪 三明治 早餐', '🌮 塔可 墨西哥卷', '🌯 卷饼 墨西哥卷', '🥗 沙拉 轻食 减肥', '🍝 意面 意大利面 面', '🍜 拉面 面条 碗面 吃面', '🍲 火锅 炖菜 一锅', '🍣 寿司 日料',
        '🍱 便当 盒饭 午餐', '🥟 饺子 水饺 煎饺', '🍤 炸虾 天妇罗 虾', '🍙 饭团 米饭', '🍚 米饭 干饭 吃饭', '🍛 咖喱饭 咖喱', '🍢 关东煮 串串', '🍡 团子 三色团子',
        '🍧 刨冰 冰沙', '🍨 冰淇淋 冰激凌', '🍦 甜筒 冰淇淋 雪糕', '🍰 蛋糕 切片蛋糕 甜点', '🎂 生日蛋糕 生日 快乐', '🧁 纸杯蛋糕 甜点', '🥧 派 苹果派 馅饼', '🍫 巧克力 甜',
        '🍬 糖果 甜 糖', '🍭 棒棒糖 甜', '🍮 布丁 焦糖布丁', '🍯 蜂蜜 甜 罐', '🍼 奶瓶 奶 宝宝', '🥛 牛奶 杯 奶', '☕ 咖啡 热饮 提神 coffee', '🍵 茶 抹茶 喝茶 茶杯',
        '🧋 奶茶 珍珠奶茶 快乐水', '🥤 饮料 可乐 吸管 杯', '🍺 啤酒 干杯 哈啤', '🍻 干杯 啤酒 碰杯 cheers', '🥂 碰杯 香槟 庆祝', '🍷 红酒 葡萄酒 微醺', '🍸 鸡尾酒 酒杯', '🍹 果汁 热带 饮料',
        '🥢 筷子 餐具', '🍽️ 餐具 盘子 刀叉', '🥄 勺子 汤匙'
      ]
    },
    activity: {
      zh: '活动', icon: '⚽', items: [
        '⚽ 足球 世界杯 运动', '🏀 篮球 运动 nba', '🏈 橄榄球 美式足球', '⚾ 棒球 运动', '🎾 网球 运动', '🏐 排球 运动', '🏉 橄榄球 运动', '🎱 台球 桌球 黑八',
        '🏓 乒乓球 国球', '🏸 羽毛球 运动', '🥊 拳击 拳套 打拳', '🎯 靶心 目标 命中 准确', '🎮 游戏手柄 游戏 开黑 game', '🕹️ 摇杆 街机 游戏 复古', '🎲 骰子 色子 随机 运气 dice', '🧩 拼图 拼图块 解谜',
        '🎨 调色盘 绘画 设计 艺术', '🎬 场记板 电影 拍摄 开拍', '🎤 麦克风 唱歌 ktv 演讲', '🎧 耳机 音乐 听歌 音频', '🎵 音符 音乐 歌曲', '🎶 多个音符 音乐 旋律', '🥁 鼓 架子鼓 节奏', '🎸 吉他 摇滚 音乐',
        '🎹 钢琴 键盘 音乐', '🎺 小号 喇叭 音乐', '🎻 小提琴 音乐', '🏆 奖杯 冠军 第一 胜利 赢', '🥇 金牌 第一名 冠军', '🥈 银牌 第二名', '🥉 铜牌 第三名', '🏅 奖牌 荣誉 成就',
        '🎖️ 勋章 荣誉 奖励', '🎪 马戏团 帐篷', '🎭 戏剧 面具 表演', '🎨 艺术 画画 颜料', '🎳 保龄球 运动', '🏹 弓箭 射箭 目标', '🎣 钓鱼 摸鱼 鱼竿', '🧗 攀岩 爬山 向上',
        '🚴 骑车 骑行 自行车', '🏊 游泳 泳池', '🏃 跑步 运动 奔跑 冲', '🧘 冥想 打坐 静心 瑜伽', '⚽ 踢球 足球', '🏓 乒乓 对打', '🎊 彩球 庆祝 恭喜', '🎉 礼花 庆祝 恭喜 派对 撒花',
        '🎁 礼物 礼品 惊喜 奖励 gift', '🏮 红灯笼 节日 春节 元宵'
      ]
    },
    travel: {
      zh: '出行', icon: '🚀', items: [
        '🚗 汽车 小汽车 开车 car', '🚕 出租车 的士 打车 taxi', '🚌 公交车 巴士 公交 bus', '🚎 电车 公交', '🏎️ 赛车 跑车 速度', '🚓 警车 警察', '🚑 救护车 急救 120', '🚒 消防车 救火 119',
        '🚜 拖拉机 农用', '🛵 电动车 小电驴 摩托', '🏍️ 摩托车 机车', '🚲 自行车 单车 骑行 bike', '🛴 滑板车 平衡车', '🚂 火车 蒸汽火车 火车头', '🚄 高铁 动车 高铁', '✈️ 飞机 航班 飞行 旅行 plane',
        '🚀 火箭 发射 起飞 冲刺 rocket', '🛸 飞碟 ufo 外星', '🚁 直升机 飞机', '⛵ 帆船 船 航行', '🚢 轮船 邮轮 大船', '⚓ 锚 停泊 港口', '🗺️ 地图 路线 旅行 map', '🧭 指南针 方向 导航',
        '🏔️ 雪山 爬山 高峰', '🌋 火山 喷发', '🏕️ 露营 帐篷 野营', '🏖️ 海滩 沙滩 度假 海边', '🏝️ 海岛 度假 无人岛', '🏠 房子 家 首页 home', '🏡 小屋 花园 家', '🏢 办公楼 公司 上班',
        '🏥 医院 看病', '🏦 银行 钱 金融', '🏨 酒店 宾馆 住宿', '🏫 学校 上学 教育', '⛽ 加油站 加油 油', '🚧 施工 路障 建设中 wip', '🗼 塔 东京塔 地标', '🗽 自由女神 纽约 美国',
        '🏰 城堡 城堡 梦幻', '⛩️ 鸟居 神社 日本'
      ]
    },
    objects: {
      zh: '物品', icon: '💡', items: [
        '💻 笔记本电脑 电脑 办公 开发 laptop', '🖥️ 台式电脑 显示器 屏幕', '⌨️ 键盘 打字 机械键盘', '🖱️ 鼠标 点击', '💾 软盘 保存 存档 save', '💿 光盘 cd dvd', '📀 光盘 dvd', '📱 手机 移动 电话 phone',
        '☎️ 电话 座机 打电话', '📞 电话听筒 接电话', '📟 传呼机 bp机', '📠 传真机 传真', '🔋 电池 电量 满电', '🔌 插头 电源 充电', '💡 灯泡 灵感 想法 点子 idea', '🔦 手电筒 照明',
        '🕯️ 蜡烛 烛光', '🔍 放大镜 搜索 查找 搜索 search 找', '🔎 放大镜 右 细节 查看', '🔒 锁 安全 加密 隐私 lock', '🔓 开锁 解锁 公开', '🔑 钥匙 密码 关键 key', '🗝️ 旧钥匙 复古 钥匙', '🔨 锤子 工具 修',
        '🪛 螺丝刀 工具 修', '🔧 扳手 工具 维修 设置', '⚙️ 齿轮 设置 配置 系统 settings', '🧰 工具箱 工具盒 百宝箱 工具', '🧲 磁铁 吸引', '🧪 试管 实验 测试', '🔬 显微镜 研究 科研', '🔭 望远镜 观察 远',
        '📦 纸箱 盒子 包裹 盒子 快递 box', '📫 邮箱 邮件 收件', '📮 邮筒 寄信', '📧 邮件 邮箱 email', '✉️ 信封 邮件 信', '📨 收信 邮件', '📝 备忘录 笔记 记录 写', '📄 文档 文件 页面',
        '📃 卷纸 文档', '📑 书签 标签 页面', '📊 柱状图 数据 统计 图表', '📈 上升 趋势 增长 行情', '📉 下降 下跌 趋势', '📅 日历 日期 日程 calendar', '📆 日历 撕页', '📇 名片 索引',
        '🗂️ 卡片盒 分类 整理', '📁 文件夹 目录 文件', '📂 打开的文件夹 文件', '🗃️ 文件柜 归档', '🗄️ 档案柜 存储', '📋 剪贴板 复制 清单', '📌 图钉 置顶 固定', '📍 定位 位置 地点 图钉',
        '📎 回形针 附件', '🖇️ 回形针 链接', '✂️ 剪刀 剪切 剪', '🖊️ 笔 签字 书写', '🖋️ 钢笔 签字', '✏️ 铅笔 写 编辑', '🖌️ 画笔 刷子 设计', '📏 直尺 测量 长度',
        '📐 三角尺 角度 数学', '🔖 书签 标记', '🏷️ 标签 价格 标记 tag', '⏰ 闹钟 提醒 起床', '⏱️ 秒表 计时 速度', '⏲️ 计时器 倒计时', '⌛ 沙漏 时间 等待', '⏳ 沙漏 沙 倒计时',
        '🧭 指南针 方向', '🔔 铃铛 提醒 通知 bell', '🔕 静音 关闭提醒', '📣 扩音器 广播 宣布', '📢 喇叭 公告 通知', '💎 钻石 宝石 值钱', '🪙 硬币 金币 钱',
        '💰 钱袋 钱 发财 有钱', '💳 信用卡 银行卡 支付', '🧾 收据 小票 发票 账单', '📶 信号 满格 wifi', '📡 卫星天线 雷达 信号 网络', '🧮 算盘 计算 算账', '🛒 购物车 购物 买 buy', '🛍️ 购物袋 买东西'
      ]
    },
    symbols: {
      zh: '符号', icon: '✅', items: [
        '✅ 对勾 完成 通过 正确 done check', '❌ 叉 错误 不 取消 x', '⭕ 圆圈 正确 对', '❗ 感叹号 注意 重要', '❓ 问号 疑问 为什么', '‼️ 双感叹号 重要 注意', '⁉️ 问叹号 疑惑', '💯 一百分 满分 绝了',
        '🔥 火 热门 爆款', '💥 爆炸 碰撞 冲击', '💫 眩晕 星光', '💢 生气 怒', '💦 汗 水花', '💨 风 快 跑', '💤 睡觉 zzz 困', '🕐 时钟 一点 时间', '🕑 时钟 两点', '🕒 时钟 三点',
        '⭐ 星 收藏 收藏', '🌟 星 闪耀', '✨ 闪', '⚡ 闪电 电 快', '❤️ 红心 爱 喜欢 心 heart', '🧡 橙心 爱', '💛 黄心 喜欢', '💚 绿心 环保 喜欢', '💙 蓝心 喜欢', '💜 紫心 喜欢', '🖤 黑心 喜欢', '🤍 白心 喜欢', '💔 心碎 失恋 难过',
        '💕 两颗心 喜欢 爱', '💖 闪亮的心 爱', '💗 爱心 心跳', '💓 心跳 心动', '💘 丘比特之箭 恋爱', '💝 礼物心 爱', '♥️ 红桃 心', '♻️ 循环 回收 环保', '⚠️ 警告 注意 小心 warning', '🚫 禁止 不行 不允许',
        '⛔ 禁止进入 不行', '🆗 OK 好的', '🆕 NEW 新 新鲜', '🆘 SOS 救命 求助', '🆚 VS 对决 对比', '🅰️ A 型血 A', '🅱️ B 型血 B', '🆒 COOL 酷', '🆓 FREE 免费', '🆙 UP 上升',
        '🔝 TOP 置顶 顶部', '🔙 BACK 返回', '🔜 SOON 即将', '➕ 加号 加 增加', '➖ 减号 减 减少', '➗ 除号 除', '✖️ 乘号 乘 错误', '🟰 等号 等于', '♾️ 无限 永久', '📛 姓名牌 禁止',
        '💬 气泡 对话 聊天 消息 chat', '💭 思考气泡 想法', '🗯️ 愤怒气泡 生气', '🗨️ 对话气泡 说话', '🔤 字母 abc', '🔠 大写字母 ABCD', '🔡 小写字母 abcd', '🔢 数字 1234', '🔣 符号', '🔟 十 10', '#️⃣ 井号 话题', '*️⃣ 星号 必填',
        '0️⃣ 零 0', '1️⃣ 一 1', '2️⃣ 二 2', '3️⃣ 三 3', '4️⃣ 四 4', '5️⃣ 五 5', '6️⃣ 六 6', '7️⃣ 七 7', '8️⃣ 八 8', '9️⃣ 九 9'
      ]
    },
    flags: {
      zh: '旗帜', icon: '🏁', items: [
        '🏁 格子旗 终点 开始 冲', '🚩 三角旗 红旗 标记', '🎌 交叉旗 日本', '🏴 黑旗 旗帜', '🏳️ 白旗 投降 和平', '🏳️‍🌈 彩虹旗 骄傲 多元', '🏴‍☠️ 海盗旗 骷髅 海盗', '🇨🇳 中国 国旗 五星红旗',
        '🇭🇰 中国香港 香港', '🇲🇴 中国澳门 澳门', '🇹🇼 中国台湾 台湾', '🇺🇸 美国 国旗 usa', '🇬🇧 英国 国旗 uk', '🇯🇵 日本 国旗 japan', '🇰🇷 韩国 国旗 korea', '🇸🇬 新加坡 国旗 singapore',
        '🇦🇺 澳大利亚 澳洲', '🇨🇦 加拿大 国旗', '🇩🇪 德国 国旗', '🇫🇷 法国 国旗', '🇮🇹 意大利 国旗', '🇪🇸 西班牙 国旗', '🇷🇺 俄罗斯 国旗', '🇧🇷 巴西 国旗', '🇮🇳 印度 国旗', '🇹🇭 泰国 国旗', '🇻🇳 越南 国旗', '🇲🇾 马来西亚 国旗'
      ]
    }
  };
  const RECENT_KEY = 'boxwz_emoji_recent_v28';
  BT.emoji = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="emSearch">搜索 Emoji <span>支持中文名、英文关键词，例如“笑”“爱心”“fire”“rocket”</span></label>
          <div class="v27-row">
            <input class="input" id="emSearch" type="search" placeholder="搜索 emoji，例如：开心 / 火 / check / heart…" autocomplete="off">
            <button class="btn btn-ghost btn-sm" type="button" id="emClear">清空搜索</button>
          </div>
        </div>
        <div class="chip-row" id="emCats" role="tablist" aria-label="Emoji 分类"></div>
        <div class="v27-row v27-row-between">
          <span class="v27-note" id="emCount">共 0 个</span>
          <div class="v27-row" style="gap:6px">
            <button class="btn btn-ghost btn-sm" type="button" id="emClearRecent">清空最近使用</button>
          </div>
        </div>
        <div id="emRecentWrap" hidden>
          <div class="field-label" style="margin-top:6px">最近使用</div>
          <div class="em-grid" id="emRecent"></div>
        </div>
        <div class="em-grid" id="emGrid" role="listbox" aria-label="表情网格"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">已选组合</span><span class="hint" id="emSelMeta">点击上方任意 Emoji 即可复制并加入组合</span></div>
          <div class="em-selected" id="emSelected" aria-live="polite"></div>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="emCopyAll">复制组合</button>
            <button class="btn btn-secondary btn-sm" type="button" id="emCopyPlain">复制纯 Emoji</button>
            <button class="btn btn-ghost btn-sm" type="button" id="emBackspace">删除最后一个</button>
            <button class="btn btn-ghost btn-sm" type="button" id="emClearAll">清空组合</button>
          </div>
        </div>
        <div class="alert alert-info">点击任意 Emoji 会立即复制到剪贴板并追加到“已选组合”；最近使用记录保存在本机 localStorage，不会上传。部分新版本 Emoji 在旧系统上可能显示为方块，这是系统字体限制。</div>
      </div>`;
    const grid = $('#emGrid', root), cats = $('#emCats', root), search = $('#emSearch', root), selEl = $('#emSelected', root);
    let activeCat = 'all';
    let selected = [];
    const flat = [];
    const seenEmoji = new Set();
    Object.keys(EMOJI_DATA).forEach((key) => {
      const c = EMOJI_DATA[key];
      c.items.forEach((line) => {
        const parts = line.trim().split(/\s+/);
        const emoji = parts.shift();
        if (!emoji || seenEmoji.has(emoji)) return;
        seenEmoji.add(emoji);
        flat.push({ emoji, name: parts[0] || '', tokens: (parts.join(' ') + ' ' + c.zh + ' ' + key).toLowerCase(), cat: key });
      });
    });
    const byName = new Map(flat.map((it) => [it.emoji, it]));
    function readRecent() { try { const a = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(a) ? a.filter((x) => byName.has(x)).slice(0, 24) : []; } catch (_) { return []; } }
    function writeRecent(list) { try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 24))); } catch (_) {} }
    function pushRecent(emoji) { const list = readRecent().filter((x) => x !== emoji); list.unshift(emoji); writeRecent(list); renderRecent(); }
    function renderRecent() {
      const list = readRecent();
      $('#emRecentWrap', root).hidden = !list.length;
      $('#emRecent', root).innerHTML = list.map((x) => `<button class="em-btn" type="button" data-em="${x}" title="${esc((byName.get(x) || {}).name || '')}" aria-label="${esc((byName.get(x) || {}).name || x)}">${x}</button>`).join('');
    }
    function renderCats() {
      const pills = [['all', '全部', '🗂️']].concat(Object.keys(EMOJI_DATA).map((k) => [k, EMOJI_DATA[k].zh, EMOJI_DATA[k].icon]));
      cats.innerHTML = pills.map(([k, zh, ic]) => `<button class="chip ${k === activeCat ? 'is-active' : ''}" type="button" role="tab" data-cat="${k}" aria-selected="${k === activeCat}">${ic} ${esc(zh)}</button>`).join('');
    }
    function renderSel() {
      selEl.innerHTML = selected.length ? selected.map((s) => `<span class="em-chip">${s.emoji}</span>`).join('') : '<span class="hint">还没有选择 Emoji，点上方任意一个开始组合。</span>';
      $('#emSelMeta', root).textContent = selected.length ? `共 ${selected.length} 个 · ${selected.map((s) => s.emoji).join('')}` : '点击上方任意 Emoji 即可复制并加入组合';
    }
    function renderGrid() {
      const q = search.value.trim().toLowerCase();
      const tokens = q.split(/\s+/).filter(Boolean);
      let list = flat;
      if (activeCat === 'all-recent') list = readRecent().map((x) => byName.get(x)).filter(Boolean);
      else if (activeCat !== 'all') list = flat.filter((it) => it.cat === activeCat);
      if (tokens.length) list = list.filter((it) => tokens.every((t) => it.tokens.includes(t) || it.emoji === t));
      $('#emCount', root).textContent = q ? `搜索“${q}”找到 ${list.length} 个` : `共 ${list.length} 个`;
      if (!list.length) { grid.innerHTML = '<div class="v27-empty">没有找到匹配的 Emoji，换个关键词试试。</div>'; return; }
      grid.innerHTML = list.map((it) => `<button class="em-btn" type="button" data-em="${it.emoji}" title="${esc(it.name)} ${esc(it.tokens.split(' ').slice(1, 4).join(' '))}" aria-label="${esc(it.name)}">${it.emoji}</button>`).join('');
    }
    function pick(emoji) {
      const it = byName.get(emoji); if (!it) return;
      selected.push(it);
      if (selected.length > 60) selected.shift();
      renderSel(); pushRecent(emoji);
      if (ctx && ctx.copy) ctx.copy(emoji, '已复制 ' + emoji);
    }
    root.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('.em-btn') : null;
      if (btn && btn.dataset.em) { pick(btn.dataset.em); return; }
      const chip = e.target instanceof Element ? e.target.closest('[data-cat]') : null;
      if (chip) { activeCat = chip.dataset.cat; renderCats(); renderGrid(); }
    });
    search.addEventListener('input', K.debounce(() => { activeCat = 'all'; renderCats(); renderGrid(); }, 100));
    $('#emClear', root).addEventListener('click', () => { search.value = ''; activeCat = 'all'; renderCats(); renderGrid(); search.focus(); });
    $('#emClearRecent', root).addEventListener('click', () => { writeRecent([]); renderRecent(); });
    function copyText(text, msg) {
      if (!text) { if (ctx && ctx.toast) ctx.toast('组合还是空的'); return; }
      if (ctx && ctx.copy) ctx.copy(text, msg);
    }
    $('#emCopyAll', root).addEventListener('click', () => copyText(selected.map((s) => s.emoji).join(''), '组合已复制'));
    $('#emCopyPlain', root).addEventListener('click', () => copyText(selected.map((s) => s.emoji).join(' '), '纯 Emoji 已复制'));
    $('#emBackspace', root).addEventListener('click', () => { if (selected.length) { selected.pop(); renderSel(); } });
    $('#emClearAll', root).addEventListener('click', () => { selected = []; renderSel(); });
    renderCats(); renderRecent(); renderGrid(); renderSel();
  };
})();