<template>
  <PlotlyChart :source="chartData" @click="handlePointClick" />
</template>

<script setup>
import { PlotlyChart } from "@local/vue-plotly";
import "@local/vue-plotly/style.css";
// 引入 Python 端导出的静态 JSON 文件
import chartData from "@/assets/charts/visit_trend.json";
const handlePointClick = (e) => {
  console.log("点击的数据点：", e.points[0]);
};
</script>
