'use strict';

const chartDataElement = document.querySelector('#adminChartData');
if (chartDataElement && typeof window.Chart === 'function') {
  let chartData = {};
  try {
    chartData = JSON.parse(chartDataElement.textContent);
  } catch (error) {
    console.error('[ADMIN CHART]', error);
  }

  Chart.defaults.font.family = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif';
  Chart.defaults.color = '#788196';

  const visitStats = chartData.visitStats || { labels: [], values: [] };
  const userStats = chartData.userStats || { labels: [], values: [] };
  const stats = chartData.stats || {};

  new Chart(document.querySelector('#visitChart'), {
    type: 'line',
    data: {
      labels: visitStats.labels,
      datasets: [{
        label: 'Lượt truy cập',
        data: visitStats.values,
        borderColor: '#0877d4',
        backgroundColor: 'rgba(8, 119, 212, .12)',
        fill: true,
        tension: .35,
        pointRadius: 4,
        pointBackgroundColor: '#0877d4'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#edf1f6' } },
        x: { grid: { display: false } }
      }
    }
  });

  new Chart(document.querySelector('#accountChart'), {
    type: 'doughnut',
    data: {
      labels: ['Hoạt động', 'Đã khóa'],
      datasets: [{
        data: [stats.activeUsers || 0, stats.disabledUsers || 0],
        backgroundColor: ['#0877d4', '#e2e7ef'],
        borderWidth: 0,
        hoverOffset: 5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: { legend: { position: 'bottom' } }
    }
  });

  new Chart(document.querySelector('#userChart'), {
    type: 'bar',
    data: {
      labels: userStats.labels,
      datasets: [{
        label: 'Tài khoản mới',
        data: userStats.values,
        backgroundColor: '#32a8ff',
        borderRadius: 6,
        maxBarThickness: 28
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#edf1f6' } },
        x: { grid: { display: false } }
      }
    }
  });

  new Chart(document.querySelector('#contentChart'), {
    type: 'bar',
    data: {
      labels: ['Bài diễn đàn', 'Bình luận', 'Đánh giá', 'Game'],
      datasets: [{
        label: 'Số lượng',
        data: [
          stats.totalPosts || 0,
          stats.visibleComments || 0,
          stats.visibleReviews || 0,
          stats.totalGames || 0
        ],
        backgroundColor: ['#0877d4', '#32a8ff', '#7c5cff', '#f0ad4e'],
        borderRadius: 7,
        maxBarThickness: 38
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#edf1f6' } },
        x: { grid: { display: false } }
      }
    }
  });
}
