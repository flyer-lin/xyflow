<script>
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';

  onMount(() => {
    // 自动跳转到 demo 页面
    goto('/demo');
  });
</script>

<div class="container">
  <h1>欢迎使用 XYFlow Demo</h1>
  <p>正在跳转到演示页面...</p>
  <p>如果没有自动跳转，请<a href="/demo">点击这里</a></p>
</div>

<style>
  .container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100vh;
    font-family: sans-serif;
  }

  h1 {
    font-size: 2rem;
    margin-bottom: 1rem;
  }

  a {
    color: #4ECDC4;
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }
</style>
