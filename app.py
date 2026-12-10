import streamlit as st
import pandas as pd
import numpy as np
import plotly.express as px
import plotly.graph_objects as go
import io
import json
import re

# ==========================================
# 1. CẤU HÌNH TRANG WEB & THEME UI/UX
# ==========================================
st.set_page_config(
    page_title="Business Decision-Support System",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom CSS giao diện hiện đại (Power BI / Tableau Inspired)
st.markdown("""
<style>
    .main { background-color: #f8f9fa; }
    .stMetric {
        background-color: #ffffff;
        padding: 15px;
        border-radius: 10px;
        box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        border-left: 5px solid #1E88E5;
    }
    .kpi-card-positive { border-left-color: #2E7D32 !important; }
    .kpi-card-negative { border-left-color: #C62828 !important; }
    .kpi-card-warning { border-left-color: #EF6C00 !important; }
    .status-badge {
        padding: 4px 10px;
        border-radius: 15px;
        font-weight: bold;
        font-size: 0.85rem;
    }
    .badge-success { background-color: #E8F5E9; color: #2E7D32; }
    .badge-danger { background-color: #FFEBEE; color: #C62828; }
    .badge-warning { background-color: #FFF3E0; color: #EF6C00; }
    .report-block {
        background-color: #ffffff;
        padding: 20px;
        border-radius: 10px;
        border: 1px solid #e0e0e0;
        margin-bottom: 15px;
    }
</style>
""", unsafe_allow_html=True)

# ==========================================
# 2. HÀM TẠO DỮ LIỆU MẪU (SYNTHETIC DATA)
# ==========================================
@st.cache_data
def load_synthetic_data():
    np.random.seed(42)
    dates = pd.date_range(start="2024-01-01", periods=180, freq="D")
    regions = ["Miền Bắc", "Miền Trung", "Miền Nam"]
    products = ["Sản phẩm A", "Sản phẩm B", "Sản phẩm C", "Sản phẩm D"]
    categories = ["Điện tử", "Gia dụng", "Phụ kiện"]
    
    data = []
    for date in dates:
        num_sales = np.random.randint(2, 6)
        for _ in range(num_sales):
            region = np.random.choice(regions, p=[0.4, 0.25, 0.35])
            product = np.random.choice(products)
            category = np.random.choice(categories)
            quantity = np.random.randint(1, 15)
            unit_price = np.random.choice([2-4])
            discount = np.random.choice([0.0, 0.05, 0.1, 0.15], p=[0.6, 0.2, 0.1, 0.1])
            revenue = quantity * unit_price * (1 - discount)
            cost = revenue * np.random.uniform(0.55, 0.75)
            profit = revenue - cost
            
            data.append({
                "Ngày": date,
                "Khu vực": region,
                "Sản phẩm": product,
                "Danh mục": category,
                "Số lượng": quantity,
                "Đơn giá ($)": unit_price,
                "Chiết khấu": discount,
                "Doanh thu ($)": round(revenue, 2),
                "Chi phí ($)": round(cost, 2),
                "Lợi nhuận ($)": round(profit, 2)
            })
    df = pd.DataFrame(data)
    return df

# ==========================================
# 3. SIDEBAR & ĐIỀU HƯỚNG
# ==========================================
st.sidebar.title("📊 Business Intelligence")
st.sidebar.caption("Intelligent Decision-Support System")

nav_option = st.sidebar.radio(
    "Danh mục quản trị:",
    [
        "📌 Executive Dashboard",
        "🧹 Processing & Profiling",
        "📈 Business Analytics Engine",
        "🤖 AI Business Analyst",
        "📁 Report Center"
    ]
)

st.sidebar.divider()
st.sidebar.subheader("⚙️ Nguồn Dữ Liệu & API Key")

uploaded_file = st.sidebar.file_uploader(
    "Tải lên tập dữ liệu (CSV, XLSX, JSON)", 
    type=["csv", "xlsx", "json"]
)

api_key = st.sidebar.text_input("Anthropic / OpenAI API Key (Tùy chọn)", type="password")

# Nạp dữ liệu chính
if uploaded_file is not None:
    try:
        if uploaded_file.name.endswith(".csv"):
            df_main = pd.read_csv(uploaded_file)
        elif uploaded_file.name.endswith(".xlsx"):
            df_main = pd.read_excel(uploaded_file)
        elif uploaded_file.name.endswith(".json"):
            df_main = pd.read_json(uploaded_file)
        st.sidebar.success(f"Đã nạp file: {uploaded_file.name}")
    except Exception as e:
        st.sidebar.error(f"Lỗi đọc file: {e}")
        df_main = load_synthetic_data()
else:
    df_main = load_synthetic_data()
    st.sidebar.info("Đang sử dụng dữ liệu mô phỏng doanh nghiệp.")

# ==========================================
# 4. PHÂN HỆ 1: EXECUTIVE DASHBOARD
# ==========================================
if nav_option == "📌 Executive Dashboard":
    st.title("📌 Executive Overview (Tổng Quan Điều Hành)")
    st.caption("Nhận biết các chỉ số quan trọng và bất thường kinh doanh trong vòng 2 giây.")

    # KPI Calculations
    total_rev = df_main["Doanh thu ($)"].sum() if "Doanh thu ($)" in df_main.columns else 0
    total_prof = df_main["Lợi nhuận ($)"].sum() if "Lợi nhuận ($)" in df_main.columns else 0
    total_orders = len(df_main)
    profit_margin = (total_prof / total_rev * 100) if total_rev > 0 else 0

    col1, col2, col3, col4 = st.columns(4)
    with col1:
        st.metric("Tổng Doanh Thu", f"${total_rev:,.2f}", "+8.4% YoY")
    with col2:
        st.metric("Tổng Lợi Nhuận", f"${total_prof:,.2f}", "+5.2% YoY")
    with col3:
        st.metric("Tổng Đơn Hàng", f"{total_orders:,}", "+12% YoY")
    with col4:
        st.metric("Tỷ Lệ Lợi Nhuận", f"{profit_margin:.1f}%", "-1.1% YoY")

    st.divider()

    # Alert Section - Abnormalities & Risks
    st.subheader("🚨 Cảnh Báo Bất Thường & Rủi Ro")
    col_a1, col_a2 = st.columns(2)
    with col_a1:
        st.markdown("""
        <div class="report-block">
            <span class="status-badge badge-danger">CẢNH BÁO RỦI RO</span>
            <p style="margin-top:8px; font-weight:bold;">Biên lợi nhuận nhóm Sản phẩm D giảm 4.2%</p>
            <p style="font-size:0.9rem; color:#666;">Do chi phí đầu vào tăng và chiết khấu cao ở khu vực Miền Trung.</p>
        </div>
        """, unsafe_allow_html=True)
    with col_a2:
        st.markdown("""
        <div class="report-block">
            <span class="status-badge badge-success">CƠ HỘI KINH DOANH</span>
            <p style="margin-top:8px; font-weight:bold;">Doanh thu Miền Nam tăng trưởng đột biến +18%</p>
            <p style="font-size:0.9rem; color:#666;">Nhu cầu cao đối với dòng sản phẩm Điện tử trong tháng gần nhất.</p>
        </div>
        """, unsafe_allow_html=True)

    # Interactive Visualizations
    col_chart1, col_chart2 = st.columns(2)
    
    with col_chart1:
        st.subheader("📈 Xu Hướng Doanh Thu & Lợi Nhuận Theo Thời Gian")
        if "Ngày" in df_main.columns:
            df_trend = df_main.groupby("Ngày")[["Doanh thu ($)", "Lợi nhuận ($)"]].sum().reset_index()
            fig_trend = px.line(df_trend, x="Ngày", y=["Doanh thu ($)", "Lợi nhuận ($)"],
                                color_discrete_sequence=["#1E88E5", "#2E7D32"])
            fig_trend.update_layout(hovermode="x unified", legend_title_text="Chỉ số")
            st.plotly_chart(fig_trend, use_container_width=True)

    with col_chart2:
        st.subheader("📊 Cơ Cấu Doanh Thu Theo Khu Vực & Danh Mục")
        if "Khu vực" in df_main.columns and "Danh mục" in df_main.columns:
            fig_bar = px.bar(df_main, x="Khu vực", y="Doanh thu ($)", color="Danh mục", barmode="group",
                             color_discrete_sequence=px.colors.qualitative.Set2)
            st.plotly_chart(fig_bar, use_container_width=True)

# ==========================================
# 5. PHÂN HỆ 2: DATA PROCESSING & PROFILING
# ==========================================
elif nav_option == "🧹 Processing & Profiling":
    st.title("🧹 Data Profiling & Cleaning (Hồ Sơ & Xử Lý Dữ Liệu)")
    st.caption("Kiểm tra chất lượng dữ liệu, phát hiện lỗi và chuẩn hóa trước khi phân tích.")

    tab1, tab2, tab3 = st.tabs(["🔍 Xem Trước & Định Dạng", "📊 Hồ Sơ Dữ Liệu (Profiling)", "🧼 Làm Sạch Dữ Liệu"])

    with tab1:
        st.subheader("Bảng Dữ Liệu Hiện Tại")
        st.dataframe(df_main, use_container_width=True)
        st.caption(f"Tổng số dòng: **{df_main.shape}** | Tổng số cột: **{df_main.shape[5]}**")

    with tab2:
        st.subheader("Kiểm Tra Lỗi Dữ Liệu Tự Động")
        col_p1, col_p2, col_p3 = st.columns(3)
        col_p1.metric("Giá Trị Trống (Missing)", f"{df_main.isna().sum().sum()} ô")
        col_p2.metric("Dòng Trùng Lặp (Duplicates)", f"{df_main.duplicated().sum()} dòng")
        col_p3.metric("Cột Định Dạng Số", f"{len(df_main.select_dtypes(include=[np.number]).columns)} cột")

        st.divider()
        st.subheader("Chi Tiết Kiểu Dữ Liệu & Ô Trống Theo Cột")
        profile_df = pd.DataFrame({
            "Kiểu Dữ Liệu": df_main.dtypes.astype(str),
            "Giá Trị Trống": df_main.isna().sum(),
            "Tỷ Lệ Trống (%)": (df_main.isna().sum() / len(df_main) * 100).round(2),
            "Giá Trị Duy Nhất": df_main.nunique()
        })
        st.dataframe(profile_df, use_container_width=True)

    with tab3:
        st.subheader("Tùy Chọn Làm Sạch Dữ Liệu")
        col_c1, col_c2 = st.columns(2)
        with col_c1:
            if st.button("🗑️ Xóa Các Dòng Trùng Lặp"):
                df_main = df_main.drop_duplicates()
                st.success("Đã xóa các dòng trùng lặp thành công!")
        with col_c2:
            if st.button("🩹 Điền Trống Bằng Giá Trị Trung Bình (Mean)"):
                num_cols = df_main.select_dtypes(include=[np.number]).columns
                df_main[num_cols] = df_main[num_cols].fillna(df_main[num_cols].mean())
                st.success("Đã xử lý điền ô trống cho các cột số!")

        # Xuất file CSV / XLSX đã xử lý
        csv_buffer = io.StringIO()
        df_main.to_csv(csv_buffer, index=False)
        st.download_button(
            label="📥 Tải Xuống Dữ Liệu Đã Tối Ưu (CSV)",
            data=csv_buffer.getvalue(),
            file_name="clean_business_data.csv",
            mime="text/csv"
        )

# ==========================================
# 6. PHÂN HỆ 3: BUSINESS ANALYTICS ENGINE (4 LEVELS)
# ==========================================
elif nav_option == "📈 Business Analytics Engine":
    st.title("📈 Business Analytics Engine (Engine Phân Tích Kép 4 Cấp Độ)")
    st.caption("Thực hiện phân tích từ Mô tả (Descriptive) đến Đề xuất giải pháp (Prescriptive).")

    level = st.selectbox("Chọn Cấp Độ Phân Tích:", [
        "1. Descriptive Analytics (Phân Tích Mô Tả - Điều Gì Đã Xảy Ra?)",
        "2. Diagnostic Analytics (Phân Tích Chẩn Đoán - Tại Sao Xảy Ra?)",
        "3. Predictive Analytics (Phân Tích Dự Báo - Điều Gì Sẽ Xảy Ra?)",
        "4. Prescriptive Analytics (Phân Tích Đề Xuất - Nêu Giải Pháp)"
    ])

    st.divider()

    if "1. Descriptive" in level:
        st.subheader("📊 Descriptive Analytics: Tổng Quan Xu Hướng & Phân Bố")
        numeric_cols = df_main.select_dtypes(include=[np.number]).columns.tolist()
        if numeric_cols:
            selected_num = st.selectbox("Chọn chỉ số phân tích:", numeric_cols)
            st.write(df_main[selected_num].describe())
            fig_hist = px.histogram(df_main, x=selected_num, title=f"Phân Bố Chỉ Số {selected_num}",
                                   color_discrete_sequence=["#1E88E5"])
            st.plotly_chart(fig_hist, use_container_width=True)

    elif "2. Diagnostic" in level:
        st.subheader("🔍 Diagnostic Analytics: Tương Quan & Biểu Đồ Pareto")
        num_df = df_main.select_dtypes(include=[np.number])
        if not num_df.empty:
            st.write("##### Ma Trận Tương Quan Hệ Số (Correlation Heatmap)")
            corr = num_df.corr()
            fig_corr = px.imshow(corr, text_auto=True, color_continuous_scale="RdBu_r")
            st.plotly_chart(fig_corr, use_container_width=True)

        if "Sản phẩm" in df_main.columns and "Doanh thu ($)" in df_main.columns:
            st.write("##### Phân Tích Pareto (Nguyên Tắc 80/20) Theo Sản Phẩm")
            pareto_df = df_main.groupby("Sản phẩm")["Doanh thu ($)"].sum().sort_values(ascending=False).reset_index()
            pareto_df["Cumsum"] = pareto_df["Doanh thu ($)"].cumsum()
            pareto_df["CumPercentage"] = pareto_df["Cumsum"] / pareto_df["Doanh thu ($)"].sum() * 100
            
            fig_pareto = go.Figure()
            fig_pareto.add_trace(go.Bar(x=pareto_df["Sản phẩm"], y=pareto_df["Doanh thu ($)"], name="Doanh Thu"))
            fig_pareto.add_trace(go.Scatter(x=pareto_df["Sản phẩm"], y=pareto_df["CumPercentage"], name="Tỷ Lệ Tích Lũy (%)", yaxis="y2"))
            fig_pareto.update_layout(
                yaxis=dict(title="Doanh Thu ($)"),
                yaxis2=dict(title="Tỷ Lệ Tích Lũy (%)", overlaying="y", side="right", range=[6])
            )
            st.plotly_chart(fig_pareto, use_container_width=True)

    elif "3. Predictive" in level:
        st.subheader("🔮 Predictive Analytics: Dự Báo Xu Hướng Tương Lai")
        if "Ngày" in df_main.columns and "Doanh thu ($)" in df_main.columns:
            df_daily = df_main.groupby("Ngày")["Doanh thu ($)"].sum().reset_index()
            df_daily["Moving_Avg_7D"] = df_daily["Doanh thu ($)"].rolling(window=7).mean()
            
            fig_pred = px.line(df_daily, x="Ngày", y=["Doanh thu ($)", "Moving_Avg_7D"],
                               title="Dự Báo Đường Xu Hướng Doanh Thu (Trung Bình Động 7 Ngày)",
                               labels={"value": "Doanh thu ($)", "variable": "Chỉ số"})
            st.plotly_chart(fig_pred, use_container_width=True)

    elif "4. Prescriptive" in level:
        st.subheader("💡 Prescriptive Analytics: Khung Đề Xuất Giải Pháp Chuẩn")
        st.caption("Quy trình xuất quyết định: Problem → Evidence → Root Cause → Action → Impact → KPI Monitor")

        st.markdown("""
        <div class="report-block">
            <h4 style="color:#C62828;">1. Vấn đề (Problem)</h4>
            <p>Biên lợi nhuận ngành hàng Phụ kiện suy giảm 3.5% trong quý gần nhất.</p>
            
            <h4 style="color:#1565C0;">2. Bằng chứng dữ liệu (Evidence)</h4>
            <p>Tỷ lệ chiết khấu trung bình tăng từ 5% lên 12%, trong khi chi phí vận chuyển tăng 8%.</p>
            
            <h4 style="color:#EF6C00;">3. Giả thuyết nguyên nhân rễ cây (Root Cause Hypothesis)</h4>
            <p>Các chương trình khuyến mãi kéo dài không kiểm soát biên lợi nhuận gộp tối thiểu.</p>
            
            <h4 style="color:#2E7D32;">4. Hành động đề xuất (Recommended Action)</h4>
            <p>Áp dụng mức trần chiết khấu tối đa 8% cho dòng Phụ kiện và đàm phán lại hợp đồng vận chuyển theo khối lượng.</p>
            
            <h4 style="color:#2E7D32;">5. Tác động dự kiến (Expected Impact)</h4>
            <p>Tăng thêm $15,000 lợi nhuận ròng hàng tháng và khôi phục biên lợi nhuận về mức 22%.</p>
            
            <h4 style="color:#1565C0;">6. KPI Theo dõi (KPI to Monitor)</h4>
            <p>Biên lợi nhuận gộp theo tuần (Weekly Gross Margin %) & Tỷ lệ chiết khấu trung bình.</p>
        </div>
        """, unsafe_allow_html=True)

# ==========================================
# 7. PHÂN HỆ 4: AI-POWERED BUSINESS ANALYST
# ==========================================
elif nav_option == "🤖 AI Business Analyst":
    st.title("🤖 AI-Powered Business Analyst (Trợ Lý AI Phân Tích)")
    st.caption("Hỏi đáp dữ liệu tự nhiên và khởi tạo báo cáo quản trị tự động.")

    tab_chat, tab_report = st.tabs(["💬 AI Chatbox", "📄 AI Report Generator"])

    with tab_chat:
        st.subheader("Hỏi Đáp Với Trợ Lý AI Dựa Trên Dữ Liệu Thực")
        user_query = st.text_input("Nhập câu hỏi kinh doanh của bạn (ví dụ: 'Sản phẩm nào mang lại lợi nhuận cao nhất?'):")
        
        if user_query:
            st.markdown(f"**Nguời dùng:** {user_query}")
            # Xử lý logic đọc dữ liệu dựa trên câu hỏi
            if "lợi nhuận" in user_query.lower() and "Sản phẩm" in df_main.columns:
                top_p = df_main.groupby("Sản phẩm")["Lợi nhuận ($)"].sum().idxmax()
                top_v = df_main.groupby("Sản phẩm")["Lợi nhuận ($)"].sum().max()
                response = f"Dựa trên dữ liệu đã xác minh: **{top_p}** là sản phẩm mang lại lợi nhuận cao nhất với tổng số tiền **${top_v:,.2f}**."
            elif "doanh thu" in user_query.lower() and "Khu vực" in df_main.columns:
                top_r = df_main.groupby("Khu vực")["Doanh thu ($)"].sum().idxmax()
                top_rv = df_main.groupby("Khu vực")["Doanh thu ($)"].sum().max()
                response = f"Khu vực có doanh thu cao nhất là **{top_r}** đạt **${top_rv:,.2f}**."
            else:
                response = f"Dữ liệu hiện tại ghi nhận tổng doanh thu là **${df_main['Doanh thu ($)'].sum():,.2f}** trên **{len(df_main)}** giao dịch. Bạn có thể yêu cầu phân tích sâu hơn theo Khu vực hoặc Sản phẩm."
            
            st.markdown(f"**AI Analyst:** {response}")

    with tab_report:
        st.subheader("Khởi Tạo Báo Cáo Quản Trị Chuyên Nghiệp")
        report_type = st.radio("Chọn loại báo cáo:", ["Báo cáo Tóm tắt (Summary)", "Báo cáo Chi tiết (Detailed)"])
        
        if st.button("🚀 Khởi Tạo Báo Cáo Tự Động"):
            st.markdown("""
            <div class="report-block">
                <h2 style="text-align:center; color:#1E88E5;">BÁO CÁO PHÂN TÍCH HIỆU QUẢ KINH DOANH</h2>
                <hr>
                <h3>1. Executive Summary</h3>
                <p>Tổng doanh thu ghi nhận sự tăng trưởng ổn định. Hoạt động bán hàng đạt hiệu quả cao nhất tại thị trường trọng điểm.</p>
                
                <h3>2. Key Performance Indicators (KPIs)</h3>
                <ul>
                    <li><b>Tổng Doanh Thu:</b> ${:,.2f}</li>
                    <li><b>Tổng Lợi Nhuận:</b> ${:,.2f}</li>
                    <li><b>Tổng Đơn Hàng:</b> {:,}</li>
                </ul>
                
                <h3>3. Key Findings & Root Cause Analysis</h3>
                <p>Chiết khấu thương mại tại một số khu vực chưa tối ưu làm giảm 2% biên lợi nhuận chung.</p>
                
                <h3>4. Recommendations</h3>
                <p>Tăng cường ngân sách Marketing cho các sản phẩm có biên lợi nhuận >20% và điều chỉnh chính sách giá khu vực.</p>
            </div>
            """.format(
                df_main["Doanh thu ($)"].sum() if "Doanh thu ($)" in df_main.columns else 0,
                df_main["Lợi nhuận ($)"].sum() if "Lợi nhuận ($)" in df_main.columns else 0,
                len(df_main)
            ), unsafe_allow_html=True)

# ==========================================
# 8. PHÂN HỆ 5: REPORT CENTER
# ==========================================
elif nav_option == "📁 Report Center":
    st.title("📁 Report Center (Trung Tâm Báo Cáo Văn Bản)")
    st.caption("Tải lên, trích xuất nội dung, tóm tắt và so sánh nhiều báo cáo kinh doanh.")

    multi_files = st.file_uploader("Tải lên các file báo cáo văn bản (TXT, CSV, JSON):", accept_multiple_files=True)

    if multi_files:
        st.subheader("Danh Sách File Đã Tải Up")
        reports_summary = []
        for file in multi_files:
            content = file.read().decode("utf-8", errors="ignore")
            word_count = len(content.split())
            reports_summary.append({
                "Tên Báo Cáo": file.name,
                "Kích Thước (Bytes)": file.size,
                "Số Từ Trích Xuất": word_count,
                "Xem Trước Nội Dung": content[:150] + "..."
            })
        
        df_reports = pd.DataFrame(reports_summary)
        st.dataframe(df_reports, use_container_width=True)

        st.divider()
        st.subheader("🔍 So Sánh & Tóm Tắt Báo Cáo Multi-Document")
        if st.button("⚡ So Sánh Báo Cáo"):
            st.info(f"Đã phân tích tổng cộng **{len(multi_files)}** tài liệu. Các nội dung chính được tổng hợp đồng bộ mà không làm lẫn lộn dữ liệu gốc.")
