import { createRouter, createWebHashHistory } from 'vue-router'
import TemplateListView from './views/TemplateListView.vue'
import DesignerPage from './views/DesignerPage.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'templates', component: TemplateListView, meta: { title: '模板列表' } },
    {
      path: '/designer/:templateId',
      name: 'designer',
      component: DesignerPage,
      meta: { title: '表单设计器' }
    },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : '表单设计器'
  document.title = `${title} · PaperForm Designer`
})

export default router
