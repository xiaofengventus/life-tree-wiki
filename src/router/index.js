import { createRouter, createWebHistory } from "vue-router";
import { requireAuth } from "@/utils/navigation";

import homeView from "@/views/首页.vue";


// 定义路由组件的懒加载函数，按需加载页面组件，减少初始加载时间
const loginView = () => import("@/views/登录页面.vue");
const userSpace = () => import("@/views/user_space.vue");
const createPost = () => import("@/views/create_user_post.vue");
const viewPost = () => import("@/views/WikiPostDetail.vue");
const createTree = () => import("@/views/evolution_user_tree.vue");
// viewTree（SVG 画布渲染）已停用：树阅读统一由 life-tree 的 DOM 渲染承担
// const viewTree = () => import("@/views/WikiTreeDetail.vue");
const searchView = () => import("@/views/WikiSearch.vue");
const notifications = () => import("@/views/notifications.vue");
const mediaLibrary = () => import("@/views/media_library.vue");
const drafts = () => import("@/views/draft_box.vue");
const userManagement = () => import("@/views/user_management.vue");
const deletedPosts = () => import("@/views/admin_deleted_posts.vue");
const officialTrees = () => import("@/views/official_tree_admin.vue");
const lifeTree = () => import("@/views/LifeTree.vue");
// 本地 SQLite 生命树（lifetree_v2.db）渲染页：数据来自 tools/lifetree-db/server.py
const lifeTreeBackbone = () => import("@/views/LifeTreeBackbone.vue");
// 同一份数据的 SVG 画布编辑页：从 DOM 页「编辑」进入，增删改同样写回 SQLite
const lifeTreeSvgEditor = () => import("@/views/LifeTreeSvgEditor.vue");
const treeContributions = () => import("@/views/tree_contributions.vue");
const columns = () => import("@/views/Columns.vue");
const collectionDetail = () => import("@/views/collection_detail.vue");
// Laup Notebook（Jupyter 式多格编辑器）：模块在 src/notebook/。
// 内核只有一套（认不出的命令原样当正文），旧 v1 文章也能载入编辑；
// v1 渲染器仍保留给存量阅读页（WikiPostDetail 按落库内核版本选）。
// 提交文章走同一条发布管道（contentFormat:'laup' → server/laup.js 重渲 → wiki-detail 展示）。
const notebookView = () => import("@/utils/notebook/NotebookView.vue");
const createHub = () => import("@/views/CreateHub.vue");
// 移动端登录授权：网页登录后生成 60 秒一次性 code，App 粘贴换会话
const mobileAuthHandoff = () => import("@/views/MobileAuthHandoff.vue");

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", name: "home", component: homeView },
    { path: "/login", name: "login", component: loginView },
    { path: "/search", name: "search", component: searchView },
    { path: "/research", redirect: "/search" },
    { path: "/wiki/:title", name: "wiki-post", component: viewPost },
    { path: "/life-tree/:id?", name: "life-tree", component: lifeTree },
    // 本地数据库版生命树：读 E:\database\html\lifetree_v2.db（467 万节点，按窗口懒加载）
    {
      path: "/life-tree-db",
      name: "life-tree-db",
      component: lifeTreeBackbone,
    },
    // SVG 画布编辑：?root=<渲染根>&node=<选中节点>，与 DOM 页共用同一套 SQLite 接口
    {
      path: "/life-tree-db/svg",
      name: "life-tree-db-svg",
      component: lifeTreeSvgEditor,
    },
    { path: "/columns", name: "columns", component: columns },
    {
      path: "/collections/:id",
      name: "collection-detail",
      component: collectionDetail,
    },
    { path: "/create-post", name: "create-post", component: createPost },
    // v1 内核的 /notebook 已停用，旧链接一律回到唯一的写作入口
    { path: "/notebook", redirect: "/laup-v2" },
    // 唯一写作入口：Laup v2 页面（单元格编辑 + 右侧可折叠的实时渲染 / PDF 预览）。
    // 旧的分散入口一律重定向过来，不再单独维护多套编辑器页面。
    {
      path: "/laup-v2",
      name: "laup-v2",
      component: notebookView,
      props: { kernel: "v2" },
    },
    { path: "/workbench", redirect: "/laup-v2" },
    { path: "/papilot", redirect: "/laup-v2" },
    // 创作中心：文章 / 树 / Notebook 三个创作入口的汇总页（B 站创作区式的左侧栏布局）
    { path: "/create", name: "create", component: createHub },
    { path: "/view-post/:id", name: "view-post", component: viewPost },
    { path: "/evolution-tree", name: "create-tree", component: createTree },
    {
      path: "/tree-contributions/:id?",
      name: "tree-contributions",
      component: treeContributions,
      meta: { requiresAuth: true },
    },
    // 树阅读统一走 life-tree 的 DOM 渲染（SVG 画布在大节点量下会卡顿/崩溃），
    // 旧 /view-tree/:id 链接（含存量数据里的）一律重定向过去
    { path: "/view-tree/:id", redirect: (to) => `/life-tree/${to.params.id}` },
    { path: "/view-tree", redirect: "/life-tree" },
    {
      path: "/user-space",
      name: "user-space",
      component: userSpace,
      meta: { requiresAuth: true },
    },
    { path: "/users/:uid", name: "public-user-space", component: userSpace },
    {
      path: "/notifications",
      name: "notifications",
      component: notifications,
      meta: { requiresAuth: true },
    },
    {
      path: "/media-library",
      name: "media-library",
      component: mediaLibrary,
      meta: { requiresAuth: true },
    },
    // 草稿箱是本机数据，访客也能进（只有「提交发布」才要登录）
    { path: "/drafts", name: "drafts", component: drafts },
    {
      path: "/mobile-auth",
      name: "mobile-auth",
      component: mobileAuthHandoff,
      meta: { requiresAuth: true },
    },
    {
      path: "/admin/users",
      name: "admin-users",
      component: userManagement,
      meta: { requiresAuth: true, siteOwnerOnly: true },
    },
    {
      path: "/admin/deleted-posts/:id?",
      name: "admin-deleted-posts",
      component: deletedPosts,
      meta: { requiresAuth: true, siteOwnerOnly: true },
    },
    {
      path: "/admin/official-trees",
      name: "admin-official-trees",
      component: officialTrees,
      meta: { requiresAuth: true, roles: ["ADMIN"] },
    },
    { path: "/:pathMatch(.*)*", redirect: "/" },
    {
      path: "/plotly-vue-test",
      name: "plotly-vue-test",
      component: () => import("@/views/plotly_vue_test.vue"),
    },
  ],
});

router.beforeEach(requireAuth);

export default router;
//记得去掉路由
