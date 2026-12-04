-- 运行输出：发布时把本机内核的执行结果随文章存一份（结构化 JSON，不是 HTML）。
-- 结构：{ codeOutputs: [ [ {type:'stream',name,text} | {type:'error'|'text',text} | {type:'image',src} ], ... ] }
-- 数组下标 = 文档里第几个代码格（顺序对齐，空输出也占一个位置）。
ALTER TABLE posts ADD COLUMN content_runtime TEXT;
ALTER TABLE post_revisions ADD COLUMN content_runtime TEXT;
PRAGMA foreign_keys = ON;
