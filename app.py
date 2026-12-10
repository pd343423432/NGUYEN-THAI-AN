import streamlit as st
import pandas as pd
import numpy as np

# 1. Cấu hình trang web
st.set_page_config(
    page_title="FORM Studio BI Dashboard",
    page_icon="📊",
    layout="wide"
)

# 2. Tiêu đề chính ứng dụng
st.title("📊 FORM Studio BI - Bảng Điều Khiển Phân Tích")
st.write("Hệ thống hiển thị và phân tích các chỉ số kinh doanh trực quan.")

# 3. Thanh bộ lọc bên cạnh (Sidebar)
st.sidebar.header("🔍 Bộ Lọc Dữ Liệu")
selected_region = st.sidebar.multiselect(
    "Chọn khu vực kinh doanh:",
    options=["Miền Bắc", "Miền Trung", "Miền Nam"],
    default=["Miền Bắc", "Miền Trung", "Miền Nam"]
)

# 4. Khởi tạo dữ liệu báo cáo
np.random.seed(42)
df = pd.DataFrame({
    "Khu vực": np.random.choice(["Miền Bắc", "Miền Trung", "Miền Nam"], 120),
    "Doanh thu (Triệu VNĐ)": np.random.randint(50, 500, 120),
    "Số đơn hàng": np.random.randint(1, 25, 120),
    "Tỷ lệ hài lòng (%)": np.random.randint(70, 100, 120)
})

# Lọc dữ liệu theo khu vực người dùng chọn
filtered_df = df[df["Khu vực"].isin(selected_region)]

if filtered_df.empty:
    st.warning("Vui lòng chọn ít nhất một khu vực ở thanh bộ lọc bên trái.")
else:
    # 5. Thẻ hiển thị chỉ số tổng quan (KPI Cards)
    kpi1, kpi2, kpi3, kpi4 = st.columns(4)
    
    total_revenue = filtered_df["Doanh thu (Triệu VNĐ)"].sum()
    total_orders = filtered_df["Số đơn hàng"].sum()
    avg_order_val = filtered_df["Doanh thu (Triệu VNĐ)"].mean()
    avg_satisfaction = filtered_df["Tỷ lệ hài lòng (%)"].mean()
    
    kpi1.metric("Tổng Doanh Thu", f"{total_revenue:,.0f} Tr VNĐ")
    kpi2.metric("Tổng Đơn Hàng", f"{total_orders:,} đơn")
    kpi3.metric("Doanh Thu TB/Đơn", f"{avg_order_val:.1f} Tr VNĐ")
    kpi4.metric("Đánh Giá Hài Lòng", f"{avg_satisfaction:.1f}%")

    st.divider()

    # 6. Hiển thị biểu đồ phân tích
    col_chart1, col_chart2 = st.columns(2)

    with col_chart1:
        st.subheader("📈 Doanh Thu Theo Khu Vực")
        revenue_by_region = filtered_df.groupby("Khu vực")["Doanh thu (Triệu VNĐ)"].sum()
        st.bar_chart(revenue_by_region)

    with col_chart2:
        st.subheader("📦 Tổng Số Đơn Hàng Theo Khu Vực")
        orders_by_region = filtered_df.groupby("Khu vực")["Số đơn hàng"].sum()
        st.line_chart(orders_by_region)

    st.divider()

    # 7. Bảng hiển thị dữ liệu chi tiết
    st.subheader("📋 Chi Tiết Bảng Báo Cáo")
    st.dataframe(filtered_df, use_container_width=True)
